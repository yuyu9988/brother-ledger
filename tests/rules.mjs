// Local Firebase emulators only. No credentials or external connections.
import assert from "node:assert/strict";
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, signInAnonymously } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  doc,
  getDocFromServer,
  setDoc,
  terminate,
} from "firebase/firestore";
import { readFile } from "node:fs/promises";
import { blank } from "../model.ts";
const projectId = "demo-brother";
function client(name) {
  const app = initializeApp(
    { projectId, apiKey: "demo", authDomain: "localhost" },
    name,
  );
  const db = getFirestore(app),
    auth = getAuth(app);
  connectFirestoreEmulator(db, "http://127.0.0.1:9099");
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  return { db, auth };
}
const owner = client("owner"),
  other = client("other");
try {
  const uid = (await signInAnonymously(owner.auth)).user.uid;
  const rules = (await readFile("firestore.rules", "utf8")).replace(
    "REPLACE_WITH_OWNER_UID",
    uid,
  );
  const res = await fetch(
    "http://127.0.0.1:9099/emulator/v1/projects/" +
      projectId +
      ":securityRules",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rules: { files: [{ content: rules }] } }),
    },
  );
  assert.ok(res.ok, await res.text());
  const row = blank(0);
  row.items[0].amount = 5000;
  const path = "users/" + uid + "/rows/" + row.id;
  const ref = doc(other.db, path);
  const denied = { code: "permission-denied" };
  await assert.rejects(getDocFromServer(ref), denied);
  await assert.rejects(setDoc(ref, row), denied);
  await setDoc(doc(owner.db, path), row);
  assert.deepEqual((await getDocFromServer(doc(owner.db, path))).data(), row);
  const second = (await signInAnonymously(other.auth)).user.uid;
  await assert.rejects(getDocFromServer(ref), denied);
  await assert.rejects(setDoc(ref, row), denied);
  await assert.rejects(
    setDoc(doc(other.db, "users/" + second + "/rows/" + row.id), row),
    denied,
  );
  console.log("rules OK");
} finally {
  await Promise.all([terminate(owner.db), terminate(other.db)]);
}
