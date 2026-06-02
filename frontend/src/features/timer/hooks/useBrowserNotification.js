import { useCallback, useEffect, useState } from "react";

/**
 * Browser notification hook
 */
export function useBrowserNotification() {
  const [permission, setPermission] = useState(
    typeof Notification !== "undefined" ? Notification.permission : "denied"
  );

  // Request permission on mount
  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().then((perm) => {
        setPermission(perm);
      });
    }
  }, []);

  const sendNotification = useCallback(
    (title, options = {}) => {
      if (typeof Notification === "undefined") {
        console.warn("Browser notifications not supported");
        return null;
      }

      if (permission !== "granted") {
        console.warn("Notification permission not granted");
        return null;
      }

      try {
        const notification = new Notification(title, {
          icon: "/logo.png",
          badge: "/logo.png",
          requireInteraction: true,
          ...options,
        });

        return notification;
      } catch (error) {
        console.warn("Failed to send notification:", error);
        return null;
      }
    },
    [permission]
  );

  const requestPermission = useCallback(async () => {
    if (typeof Notification === "undefined") {
      return "denied";
    }

    const perm = await Notification.requestPermission();
    setPermission(perm);
    return perm;
  }, []);

  return {
    permission,
    sendNotification,
    requestPermission,
    isSupported: typeof Notification !== "undefined",
  };
}
