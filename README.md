# Card binder

A website for tracking a Pokémon card collection by set and by Pokémon. It needs a free Firebase project (sign-in and database) and a free GitHub account (hosting). Menu names in both consoles can move around a little.

## Set up

### 1. Create a Firebase project
Open https://console.firebase.google.com, sign in with your Google account and create a project, for example `card-binder`. You do not need Google Analytics. Stay on the free **Spark** plan and do not add a card.

### 2. Turn on Google sign-in
Go to **Security > Authentication** and click **Get started** if you see it. On the **Sign-in method** tab, enable **Google**, choose a support email and click **Save**.

### 3. Connect the site to your project
On the project overview page, click the web icon (`</>`), enter a nickname and click **Register app**. Firebase shows a `firebaseConfig` block. Open `firebase-config.js` in a text editor, copy each value between the matching quotes, and save. These values are allowed to be public.

### 4. Create the database and its rules
Go to **Databases & Storage > Firestore** and click **Create database**. Pick a location near you (it cannot be changed later) and **Production mode**. Then open the **Rules** tab, replace everything there with the contents of `firestore.rules`, and click **Publish**. These rules let each person open only their own binder.

### 5. Put the site online
On https://github.com, create a **public** repository, for example `card-binder`. Choose **uploading an existing file** and drag in all the files from this folder (the files themselves, not the folder). Click **Commit changes**. Then open **Settings > Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save. The address appears on that page, usually within 10 minutes: `https://YOUR-NAME.github.io/card-binder/`

### 6. Allow sign-in from that address
In Firebase, go to **Security > Authentication > Settings > Authorized domains** and add `YOUR-NAME.github.io` (no `https://`, nothing after `.io`).

### 7. Bring in your cards
Open your site, sign in, then go to **More > Restore a backup** and choose `card-binder-backup.json`. Do not upload that file to GitHub: the repository is public.

## Keep a backup
Your cards are only in your Firebase project, so save a copy now and then with **More > Save a backup**. The Goals page reminds you after 30 days.

## Changing the site later
Upload the changed file to the same repository with the same name. Your saved cards are in Firebase, so replacing site files does not affect them. Keep your own filled-in `firebase-config.js`.

| File | What it is |
|---|---|
| `index.html` | The whole app: layout, colours and behaviour |
| `store.js` | Sign-in and saving |
| `scan.js` | The built-in reader for card numbers (camera or photo) |
| `icon.png` | The icon for browser tabs and the phone home screen |
| `firebase-config.js` | Your project's details |
| `firestore.rules` | Database rules to paste into Firebase |
| `pictures.json` | Which English picture stands in for a missing Japanese one |
| `sets.json`, `cards.json`, `pokemon.json` | The card list |
| `TCGDEX-LICENSE.txt` | The licence for the card list. Keep it |

Card data comes from the TCGdex cards database (MIT licence, Copyright (c) 2021 TCGdex). Pokémon names come from PokeAPI. This is a fan-made tool, not an official Pokémon product.
