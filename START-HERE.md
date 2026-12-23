# Cravely: what is in this folder

| Folder | What it is | Do I touch it? |
|---|---|---|
| **store-app** | The store owner app: log in, upload a menu photo or PDF, edit it, get the QR code. It also serves the customer menu when the QR is scanned. Double-click `start-app.bat` to run it. | Yes |
| **customer-menu** | The source of the customer menu page. `Main.dc.html` is the one file to change. `npm run build` builds it and copies it into the store app. | **Yes, this is where changes are made.** |
| **customer-menu/build** | The built page (`index.html` + photos). | No. The build creates it. |
| **docs** | Everything decided and built. Start with `README.md` inside. | When something changes |
| **sites/diner-menu** | Its own git repository; publishes the sample menu to https://nithish-kumar-design.github.io/hellomenu/ . To publish: copy `customer-menu/build` into it, commit, push. | Only to publish |
| **sites/portal-demo** | Its own git repository; the online demo of the owner app, https://nithish-kumar-design.github.io/ScrollMyMenu/ . | Only to publish |

For the customer menu the order is: change `customer-menu/Main.dc.html`, run `npm run build`, publish from `sites/diner-menu`. `store-app` is the owner side and uses the page the build gives it.

Note: `customer-menu/build` can be **ahead** of what is live. `sites/diner-menu` is what is live.
