# FindIt Campus

A student loses a black bag in the library. Someone finds a similar backpack. How can they check whether it belongs to the student without publishing every detail?

I built FindIt Campus to explore that question in my backend development course. Students report items and compare possible matches. A professor checks a private ownership detail, reviews the claim and records the handover.

**[Open FindIt Campus](https://findit-campus-kes-26.stoutcatkin128.chatgpt.site/)**

Sign in with Google, GitHub, verified email and password, or ChatGPT. To create a class, choose **Professor**, open your classroom and copy its student link. Two different student accounts can use that link to try the steps below. Use fictional details and sample photos only. A classroom creator acts as the professor for that room. FindIt does not verify university affiliation.

## How a bag gets back to its owner

1. A student posts a lost bag. The professor checks the report and either publishes it or explains what to correct.
2. A different student reports a found backpack. Once both reports pass review, FindIt compares the category, dates, location and title words.
3. The owner checks the suggested match and submits a private detail, such as a yellow star inside a pocket. Only one claim can be active at a time.
4. The professor checks the proof, approves the claim and records the return. The student closes their original lost report after receiving the bag.

![A suggested match for two fictional reports at the library](docs/match.png)

![Sample claim history showing approval and return](docs/timeline.png)

## Run the Node.js project

Use Node.js 24 with npm. From the project directory, run

```bash
npm ci
npm start
```

Open [the local app](http://127.0.0.1:3110/). The first launch prints a randomly generated professor password. Save it privately. Use the Student tab to register a fictional student. Open separate browser profiles for different accounts. On a Mac, `bash Start.command` also installs dependencies if needed and opens the app.

The default app uses Express and SQLite. To try the separate MongoDB store, stop the local server and run `npm run mongo`. The first run may download a MongoDB binary. The sample catalogue uses SQLite in both modes. See the [local setup guide](docs/local-guide.md) for account management, imports and the full classroom walkthrough.

## What I tested

| Check | Result |
| --- | --- |
| `npm test` | 47 of 47 passed with SQLite |
| `npm run test:mongo` | The same 47 cases passed with MongoDB |
| [Postman collection](postman/FindIt.postman_collection.json) | 16 of 16 assertions passed against the local server |
| Local browser walkthrough | Two students and one professor completed the review, claim and return. Records survived a restart. |
| `node hosted/workflow.test.mjs` | Hosted code passed with simulated identities and storage. |

Run `npm run study` to repeat five searches across 20 sample items. Adding location and category filters reduced the total results displayed from 27 to 6, a 77.78% reduction. The experiment measures the number of results a student has to review. It cannot tell us how many real items people recover.

## Where to find the course concepts

| Modules | Implementation |
| --- | --- |
| 1, 3 | Node.js, Express routing, REST methods, request validation and error responses in [server.js](server.js) and [reports.js](reports.js) |
| 2 | SQLite tables, parameterised queries and joins in [campus.sql](campus.sql) and [database.js](database.js) |
| 4, 5 | Password hashing, JWT sessions, middleware and professor permissions in [auth.js](auth.js), [passwords.js](passwords.js) and [desk.js](desk.js) |
| 6, 7 | Asynchronous photo storage, buffers and file or CSV streams in [photos.js](photos.js) and [desk.js](desk.js) |
| 8–10 | Mongoose models, CRUD, queries and account checks in [mongo.js](mongo.js), [user.js](user.js), [report-store.js](report-store.js) and [accounts.js](accounts.js) |

## Hosted and local applications

The root directory contains the Node.js coursework. The [hosted version](hosted/worker/index.js) adapts the same classroom workflow to a Cloudflare Worker with Firebase Authentication, ChatGPT sign-in and R2 storage. Accounts, uploads and databases stay separate. The live site has a 250-report limit per classroom. The local app uses password-based accounts and processes uploaded images with Sharp.

Keep private proof, personal photos and real student information off the public site. The sample screenshots show fictional reports.


## Returning to your account

Use the same account and provider when you come back. Firebase verifies your email before opening a classroom. Your most recent student class is saved against your account. Professor access remains tied to the original classroom owner. ChatGPT identities stay separate from Firebase, even for the same email. Using independent browser sessions allows different students to work at the same time.

For the hosted Worker, configure FIREBASE_PROJECT_ID and FIREBASE_WEB_KEY from the Firebase web app, enable email and password authentication, and allow the exact site domain. Set FIREBASE_GOOGLE and FIREBASE_GITHUB to on only for enabled providers. Configure the GitHub client secret in Firebase only. Credentials and databases are excluded from this repository. Run `node hosted/workflow.test.mjs` to test the hosted logic with simulated identities and storage.
