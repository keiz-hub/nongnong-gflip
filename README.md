# Nongnong G FlipCard 🎄

A Christmas card-picking game for ninongs and ninangs to give aguinaldo to their inaanak.
Plain HTML, CSS and JavaScript. No server, account or database.

## Put it online free (GitHub Pages)
1. Sign in at github.com and create a **public** repository, for example `nongnong-g-flipcard`.
2. Choose **Add file > Upload files**, drag in all the files from this folder (not the zip itself), then **Commit changes**.
3. Open **Settings > Pages**. Under "Build and deployment" choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
4. After a few minutes your link appears there: `https://YOUR-USERNAME.github.io/nongnong-g-flipcard/`

## How to play
1. On the first visit, set the number of cards, amounts and chances. The total must be exactly 100%.
2. Tap **Full screen**, then **Shuffle**, and let your inaanak pick.
3. To open settings in full screen, press and hold the title for 3 seconds.

## Card types
Each card can be **Money**, **Try next year** or **Meme face** (no prize). Each has its own chance.
To use a different meme, replace `meme.jpg` (portrait, about 420 x 600).

## Good to know
- Settings stay on each device. Sharing the link does **not** share your amounts or chances.
- The chances decide the prize, not the card tapped. A 0% card can never be won.
  The other cards are filled in afterwards with the remaining amounts.
- The PIN only keeps a curious inaanak out. It is not real security.
  Forgot it? Clear this site's data in your browser.
- iPhone and the Facebook in-app browser may not allow true full screen. The game still hides its
  buttons. On iPhone, open it in Safari, tap **Share > Add to Home Screen**.

## Customize
- Starting amounts and chances: `DEFAULT_CARDS` at the top of `app.js`
- Colors: the variables at the top of `style.css`
- Title: `index.html`

Free to use, copy and change (MIT License).
