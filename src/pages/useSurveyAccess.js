import { useCallback, useEffect, useRef, useState } from "react";
import { loadGoogleMaps } from "../services/GoogleMapsLoader";

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location is not supported on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15_000,
      maximumAge: 0,
    });
  });
}

async function resolveAddress(latitude, longitude) {
  try {
    const maps = await loadGoogleMaps();
    const results = await new Promise((resolve, reject) => {
      new maps.Geocoder().geocode(
        { location: { lat: latitude, lng: longitude } },
        (items, status) => status === "OK" ? resolve(items) : reject(new Error(status)),
      );
    });
    const first = results?.[0];
    const localityComponent = first?.address_components?.find((component) =>
      component.types.some((type) => ["neighborhood", "sublocality", "locality"].includes(type)));
    return {
      address: first?.formatted_address ?? "",
      locality: localityComponent?.long_name ?? "Survey location",
    };
  } catch {
    return { address: "", locality: "Survey location" };
  }
}

export function useSurveyAccess() {
  const [gps, setGps] = useState(null);
  const [gpsError, setGpsError] = useState("");
  const [camera, setCamera] = useState("checking");
  const request = useRef(null);
  const refreshGps = useCallback(async () => {
    const id = Symbol();
    request.current = id;
    setGps(null);
    setGpsError("");
    try {
      const { coords, timestamp } = await getPosition();
      if (id !== request.current) return;
      const { latitude, longitude, accuracy, altitude } = coords;
      if (![latitude, longitude, accuracy].every(Number.isFinite)) throw new Error();
      const point = { latitude, longitude, accuracyM: accuracy, altitudeM: altitude };
      const lookup = resolveAddress(latitude, longitude);
      setGps({ point, timestamp, lookup });
      const address = await lookup;
      if (id === request.current) setGps({ point: { ...point, ...address }, timestamp, lookup });
    } catch (error) {
      if (id === request.current) setGpsError(error.code === 1
        ? "Allow location in site settings, then retry."
        : "GPS unavailable. Turn on precise location and retry outdoors.");
    }
  }, []);

  const checkCamera = useCallback(async () => {
    setCamera("checking");
    try {
      const permission = await navigator.permissions?.query({ name: "camera" }).catch(() => null);
      if (permission?.state !== "granted") {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        stream.getTracks().forEach(track => track.stop());
      }
      setCamera("ready");
    } catch {
      setCamera("blocked");
    }
  }, []);

  useEffect(() => {
    // Avoid a duplicate permission request during React's development remount.
    const timer = setTimeout(() => {
      refreshGps();
      checkCamera();
    }, 0);
    return () => {
      clearTimeout(timer);
      request.current = null;
    };
  }, [checkCamera, refreshGps]);

  return { gps, gpsError, refreshGps, camera, checkCamera, setCamera };
}
