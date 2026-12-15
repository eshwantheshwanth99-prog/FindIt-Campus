# FindIt Campus
One local website with two roles. Students post lost or found items. Professors check reports, review claims and record handovers.

## Start on a Mac

Download the source ZIP from GitHub. Extract it, open the folder containing package.json in VS Code, then choose Terminal → New Terminal.

```bash
bash Start.command
```

Use Node.js 24 and stay online for the first installation. Keep Terminal open. Save the generated professor password privately on the first run. The browser opens [FindIt Campus](http://127.0.0.1:3110/). If it does not open, visit the link manually. Do not share a screenshot containing the password.

If you moved or renamed the folder, open the folder containing this README and package.json in VS Code. Choose Terminal → New Terminal and run `bash Start.command`. Windows users can run Start FindIt.cmd.

Use Control+C in the server terminal to stop. Start from the same folder next time. You will need to sign in again. Accounts, reports, images and decisions persist. An old FindIt installation on port 3000, 3001 or 3107 is separate. Keep it intact until you have checked this version.

## Optional import before you create any students

Skip this section for a fresh project. Only the local SQLite student accounts and reports in compatible earlier FindIt folders can be imported. Old code changes and MongoDB accounts stay in the earlier project. Test data comes with the new app. If your old version has no accounts database, create a new student account instead.

1. Start Campus once to create the professor and save the password. Do not register a student yet. Stop both servers with Control+C and keep a backup of both folders.
2. In Terminal, run the following lines if your old project is in Downloads/FindIt_Bag. Replace only the old folder path if it is elsewhere, for example Downloads/FindIt_Fixed/FindIt. You can drag the old folder from Finder into Terminal to enter its path.

```bash
node import-local.js "$HOME/Downloads/FindIt_Bag" &&
bash Start.command
```

The importer reads the old database without writing to it. It refuses to merge into a Campus database with existing students or reports. Compatible photos and claim records come across. Imported reports get new FI numbers and wait for professor review. Earlier versions do not have a full decision history. If the importer stops, check the message. You can always run Campus without importing.

## Show both roles on one Mac

Use a regular browser window for a student and a private window for the professor. Both open http://127.0.0.1:3110/. Regular tabs share a session. For a second student, use another browser or sign out of the first student account. Use fictional data for your classroom demonstration.

1. **Student** → **Create account**. Use a test email like owner@example.test and a new password of at least eight characters. Choose **+ Report item** → **I lost an item**. Enter Black bag, choose Bags, select the location and date, add a description and press **Post report**. JPEG and PNG images up to 5 MB are optional. The [black bag shortcut](http://127.0.0.1:3110/?bag=1) prepares an editable draft. It never submits automatically.
2. **Professor** → sign in with professor@findit.test and the first-run password. Select **Review reports** → **Refresh**. Check the report and photo. Approve or reject it with a reason. To demonstrate a correction, reject it and have the student use **My reports** → **Edit**, then approve the revised report.
3. **Second student** → post a found Black backpack in Bags at the same place and date. The professor approves this report too. Only approved reports appear for other students.
4. **First student** → **Matches** → **Claim item**. Submit a private identifying detail. Do not include ID numbers, passwords or anything sensitive. Found items can also be claimed directly from **Found**. A student cannot claim their own report or a sample.
5. **Professor** → **Review claims** → compare the proof to the item. Enter a reason and approve or reject. Use **Mark returned** only when the item has been handed over. Rejection reopens a found item for claims.
6. **First student** → **My claims** to see the decision, then **My reports** → **Mark recovered** on the original lost report. This is a separate confirmation because a suggested match may be wrong.

## What to demonstrate

- Statistics and in-app notification counts refresh roughly every 15 seconds while the dashboard is visible. Click **Refresh** to update the open list immediately. Notifications can be marked read. The app sends no emails or phone alerts.
- **Matches** compares open, approved reports from different students. It checks for opposite types, equal category, and a find date within 0 to 30 days after the loss. A shared title word of at least three characters or the same location is required. Matching uses text and dates, not image recognition. It never approves ownership.
- **History** shows a timeline of submissions, edits and decisions on retained reports or claims. The claimant and professors can see the claim decision reason. Only professors see submitted proof in the review dashboard. Deleting a report removes its history. Reports with claims cannot be deleted.
- **Download CSV** exports the item ID, type, category, location, event date, review state and status for professors. The student view offers **Show sample items** for the search experiment. The 20 samples are excluded from statistics, suggestions and review queues.
- **Other campus location** can be used if a place is missing. Put the general location in the description. The locations in campus.sql are examples.

## Professor accounts

Run these commands only as the person managing the local project. Stop the server, open the Campus folder in VS Code and choose a new terminal. Run only the command you need. Save the generated password privately. Start again with `bash Start.command`.

| Task | Command |
| --- | --- |
| Reset the default professor password | `npm run professor -- reset` |
| Add a new professor | `npm run professor -- add faculty@example.test` |
| Reset that professor's password | `npm run professor -- reset faculty@example.test` |

Student signup cannot create a professor. The local operator controls the computer and can reset staff credentials, so this is a classroom demonstration. Run only on a trusted machine. Other computers cannot connect to 127.0.0.1 on your Mac. A real college service would require hosting, HTTPS, verified accounts and college administration.

## Code and verification

From the project folder, after installation, use `npm test` for isolated SQLite tests and `npm run study` for the original search experiment. The Postman collection in postman/ uses port 3110. The experiment uses 20 fixed samples. Its reduction of 27 results to 6 measures the size of five result lists, not the likelihood of recovering a lost item.

- server.js and auth.js handle Express routes, JWT sessions and login. accounts.js and professor.js manage users. New passwords use scrypt, and older bcrypt hashes are supported.
- reports.js validates reports. report-store.js saves them. desk.js handles approvals, claim decisions and CSV streaming. dashboard.js generates matches, notifications and statistics. photos.js validates, resizes and streams images.
- The launcher uses SQLite in .findit-local and photos in uploads/SQLite. Back up the whole folder with the server stopped. Do not share the live database, uploaded photos or professor credentials with a class submission.
- Optional MongoDB exercise: stop SQLite first, then run `npm run mongo` and open the same URL. A separate database and professor account are used. The first start downloads MongoDB or uses FINDIT_MONGO_URI if configured. Use `npm run test:mongo` for isolated MongoDB tests. In MongoDB mode run `node professor.js reset` for a reset with the same MongoDB configuration. SQLite continues to provide sample search and campus choices.
