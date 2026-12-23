# Cravely: what is in this folder

| Folder | What it is | Do I touch it? |
|---|---|---|
| **1_Documentation** | Everything we decided and built, written down: product, design rules, decisions, how to build and publish, testing, open items. Start with `README.md` inside. | Read it. |
| **2_Source_Code_Edit_Here** | The source of the diner menu page. `Main.dc.html` is the one file to change. Run `npm install` once, then `npm run build`. | **Yes, this is where changes are made.** |
| **3_Latest_Build_Ready_To_Publish** | The finished page (`index.html` + 48 photos). It is created by the build and is exactly what is live. | No. It is generated; delete and rebuild any time. |
| **5_Owner_Web_App** | The store-owner app (new): log in with a mobile number, upload a menu photo or PDF, get the menu page and a QR code in about a minute. Double-click `start-app.bat` to run it with your keys (`.env`); it prints the address to open on your phone. See its README and DEPLOY.md. | Run it, or build on it. |
| **6_Owner_Portal_Demo_GitHub_Pages** | The git repo for the **online demo of the owner portal** (browser-only, sample data), published at https://nithish-kumar-design.github.io/ScrollMyMenu/ . Created from folder 5 by `npm run build:static`. | Only to publish the demo. |
| **4_Website_Repo_GitHub_Pages** | The git repository that publishes the page to https://nithish-kumar-design.github.io/hellomenu/ . To deploy: copy folder 3 into it, commit, push. | Only to deploy. |

Folders 1-4 are the order of work for the customer menu page: read (1), change (2), build (3), publish (4). Folder 5 is a separate app (the owner side) that uses the page built in folder 3.

Note: folder 3 can be a little **ahead** of what is live (it now includes a security fix and a hook the owner app needs). Folder 4 is what is live.
