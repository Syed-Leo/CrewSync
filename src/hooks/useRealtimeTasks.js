import { useEffect, useState } from "react";
import { subscribeToTasks } from "../services/firebase/taskService";

export default function useRealtimeTasks() {
  const [activeTasks, setActiveTasks] = useState([]);

  useEffect(() => {
    const unsubscribe = subscribeToTasks((tasks) => {
      setActiveTasks(tasks);
    });

    return unsubscribe;
  }, []);

  return activeTasks;
}