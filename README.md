# ETHub setup (GitHub Pages)

Files: index.html, chat.html, media.html, admin.html, app.js, config.js, style.css.
Upload all of them to the root of your GitHub repo and turn on Settings > Pages (main branch, / root).
Then fill in config.js with the three services below (all free, no credit card).

## 1. Firebase (users, login, chat)
1. https://console.firebase.google.com > Create project.
2. Build > Authentication > Get started > Sign-in method > enable **Email/Password**.
3. Authentication > Settings > Authorized domains > add your GitHub domain (e.g. `ethantranhub.github.io`).
4. Build > Firestore Database > Create database (production mode).
5. Firestore > **Rules** tab > replace everything with the rules below > Publish.
6. Project settings (gear) > General > Your apps > Web (`</>`) > register app > copy the `firebaseConfig` values (apiKey, authDomain, projectId, appId) into config.js.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function signedIn() { return request.auth != null && request.auth.token.email_verified == true; }
    function isAdmin() { return signedIn() && request.auth.token.email == 'etransd@gmail.com'; }
    function isApproved() {
      return signedIn() && get(/databases/$(db)/documents/users/$(request.auth.uid)).data.status == 'approved';
    }
    match /users/{uid} {
      allow read: if request.auth != null && (request.auth.uid == uid || isAdmin());
      allow create: if request.auth != null && request.auth.uid == uid
        && request.resource.data.status == 'pending' && request.resource.data.role == 'user';
      allow update: if isAdmin()
        || (request.auth.uid == uid && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['lastSeen']));
    }
    match /messages/{id} {
      allow read: if isApproved();
      allow create: if isApproved() && request.resource.data.uid == request.auth.uid
        && request.resource.data.text is string && request.resource.data.text.size() <= 500;
      allow delete: if isAdmin() || (isApproved() && resource.data.uid == request.auth.uid);
    }
    match /media/{id} {
      allow read: if isApproved();
      allow create: if isApproved() && request.resource.data.uid == request.auth.uid;
      allow delete: if isAdmin() || (isApproved() && resource.data.uid == request.auth.uid);
    }
  }
}
```
Admin: register on the site with **etransd@gmail.com** and click the confirmation link in your inbox. That account becomes the administrator automatically. Only a verified email can be admin, so nobody else can claim it.

## 2. EmailJS (approval email to etransd@gmail.com)
1. https://www.emailjs.com > sign up > Email Services > Add service (Gmail) > note the **Service ID**.
2. Email Templates > Create. Set **To Email** to `etransd@gmail.com`. Subject: `ETHub: new user waiting for approval`. Body:
   ```
   {{user_name}} ({{user_email}}) registered on ETHub.
   Approve or reject here: {{admin_link}}
   ```
   Save and note the **Template ID**.
3. Account > General > copy the **Public Key**.
4. Put the three values in config.js. (Optional: in EmailJS security settings, limit to your site's domain.)

## 3. Cloudinary (photo and video storage)
1. https://cloudinary.com > sign up (free) > Dashboard > copy **Cloud name**.
2. Settings > Upload > Upload presets > Add preset > Signing mode: **Unsigned** > Save, and copy the preset name.
3. Put both in config.js.

## Notes
- New users: register > confirm email > admin gets an email > admin approves in the Admin page > user can enter.
- Admin page: approve, reject, remove or restore users, delete a user's content, and see user counts, last-seen times, message and upload counts, and recent activity.
- "Remove" blocks access immediately. The login itself stays in Firebase > Authentication; delete it there if you want it gone entirely.
- Deleting a photo or video removes it from the gallery. The file stays in your Cloudinary library; delete it there to free space.
- Uploaded file links are long and unguessable, but anyone who gets a link can open it. That is the trade-off of the no-credit-card option.
