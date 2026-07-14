import { useEffect, useState } from "react";
import { subscribeToUsers } from "../services/firebase/userService";

export default function useRealtimeUsers() {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const unsubscribe = subscribeToUsers((users) => {
      setUsers(users);
    });

    return unsubscribe;
  }, []);

  return users;
}