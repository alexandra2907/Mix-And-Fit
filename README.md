# Mix & Fit

A web app to build a digital closet from photos of your clothes, track what each item cost, create and plan outfits, and share them with friends.

**Team:** Carla, Adna, Alexandra

## Features
- Login with e-mail and password or Google, password reset, e-mail verification
- Closet: add, edit, filter, delete items with photos (file, phone camera or live camera) and prices
- Outfits: builder, categories, random outfit, favorites, outfit worth
- Calendar with planned outfits, today's outfit on the home page, reminder e-mail
- Friends, sharing outfits with live likes and comments
- Profile with dark mode, accent color and text size
- E-mails: welcome, verification, reminder

## Technologies
React, Vite, React Router, Firebase (Authentication, Cloud Firestore, Hosting), Cloudinary, EmailJS

## Run it locally
    git clone https://github.com/alexandra2907/Mix-And-Fit.git
    cd Mix-And-Fit/mix-and-fit
    npm install
    npm run dev

Open http://localhost:5173. Always run the npm commands inside the `mix-and-fit` folder.

## Structure
- `src/pages`: one file per page
- `src/components`: shared pieces (layout, photo picker, price editor, reminder runner)
- `src/*.js`: helpers for Firebase, Cloudinary, e-mail and settings
- Firestore security rules: each user can only access their own data; sharing uses an explicit list of allowed users

## Planned
Delete my account, login with username, statistics (cost per wear), interactive tutorial, UI.
