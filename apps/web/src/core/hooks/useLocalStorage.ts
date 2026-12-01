import type { Dispatch, SetStateAction } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

declare global {
  interface WindowEventMap {
    "local-storage": CustomEvent<{ key: string }>;
  }
}

type UseLocalStorageOptions<T> = {
  serializer?: (value: T) => string;
  deserializer?: (value: string) => T;
  initializeWithValue?: boolean;
};

const IS_SERVER = typeof window === "undefined";

export default function useLocalStorage<T>(
  key: string,
  initialValue: T | (() => T),
  options: UseLocalStorageOptions<T> = {},
): [T, Dispatch<SetStateAction<T>>, () => void] {
  const { initializeWithValue = true } = options;

  const serializerRef = useRef(options.serializer ?? JSON.stringify);
  const deserializerRef = useRef(options.deserializer ?? JSON.parse);

  const initialValueRef = useRef<T>(
    typeof initialValue === "function"
      ? (initialValue as () => T)()
      : initialValue,
  );

  const getInitialValue = useCallback(() => initialValueRef.current, []);

  const [storedValue, setStoredValue] = useState<T>(() => {
    if (!initializeWithValue || IS_SERVER) {
      return getInitialValue();
    }

    try {
      const item = window.localStorage.getItem(key);
      return item ? deserializerRef.current(item) : getInitialValue();
    } catch (err) {
      console.warn(`Error reading localStorage key “${key}”:`, err);
      return getInitialValue();
    }
  });

  // The value in memory, for an updater when storage can't be read.
  const latestRef = useRef(storedValue);
  useEffect(() => {
    latestRef.current = storedValue;
  }, [storedValue]);

  const setValue: Dispatch<SetStateAction<T>> = useCallback(
    (value) => {
      if (IS_SERVER) {
        console.warn(
          `Tried setting localStorage key “${key}” in a non-client environment.`,
        );
        return;
      }

      // Storage holds the current value for every instance on this key, so
      // an updater sees what another instance last set. The write and the
      // sync event stay out of React's state updater: that runs during
      // render, where notifying other instances is an error.
      let prev: T;
      try {
        const item = window.localStorage.getItem(key);
        prev = item ? deserializerRef.current(item) : latestRef.current;
      } catch {
        prev = latestRef.current;
      }
      const newValue =
        typeof value === "function" ? (value as (prev: T) => T)(prev) : value;
      setStoredValue(newValue);
      try {
        window.localStorage.setItem(key, serializerRef.current(newValue));
      } catch (err) {
        console.warn(`Error setting localStorage key “${key}”:`, err);
        return;
      }
      window.dispatchEvent(
        new CustomEvent("local-storage", { detail: { key } }),
      );
    },
    [key],
  );

  const removeValue = useCallback(() => {
    if (IS_SERVER) {
      console.warn(
        `Tried removing localStorage key “${key}” in a non-client environment.`,
      );
      return;
    }
    try {
      window.localStorage.removeItem(key);
      setStoredValue(getInitialValue());
      window.dispatchEvent(
        new CustomEvent("local-storage", { detail: { key } }),
      );
    } catch (err) {
      console.warn(`Error removing localStorage key “${key}”:`, err);
    }
  }, [key, getInitialValue]);

  useEffect(() => {
    if (IS_SERVER) {
      return;
    }

    const handleStorageChange = (
      event: StorageEvent | CustomEvent<{ key: string }>,
    ) => {
      const eventKey = "key" in event ? event.key : event.detail?.key;

      if (eventKey === key) {
        try {
          const item = window.localStorage.getItem(key);
          setStoredValue(
            item ? deserializerRef.current(item) : getInitialValue(),
          );
        } catch (err) {
          console.warn(`Error syncing localStorage key “${key}”:`, err);
          setStoredValue(getInitialValue());
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      "local-storage",
      handleStorageChange as EventListener,
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        "local-storage",
        handleStorageChange as EventListener,
      );
    };
  }, [key, getInitialValue]);

  return [storedValue, setValue, removeValue];
}
