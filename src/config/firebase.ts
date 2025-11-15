import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyBPwagBb079mNbYvxfbysqO9JBYKFGgMj4",
  authDomain: "rccaronline-660dd.firebaseapp.com",
  databaseURL: "https://rccaronline-660dd-default-rtdb.firebaseio.com",
  projectId: "rccaronline-660dd",
  storageBucket: "rccaronline-660dd.firebasestorage.app",
  messagingSenderId: "429805154224",
  appId: "1:429805154224:web:bffb54ea8101c5fe5a3075"
};

const app = initializeApp(firebaseConfig);
export const database = getDatabase(app);
