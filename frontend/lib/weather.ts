"use client";
import { useEffect, useState } from "react";
import { getWeather, type Weather } from "./api";

export const coldLabel = (c: number) => (c <= 5 ? "Severe cold" : c <= 10 ? "Cold" : "Cool");

// Every 10 minutes, not 5 s. Any error (503 WEATHER_UNAVAILABLE too) hides the chip.
export function useWeather() {
  const [w, setW] = useState<Weather | null>(null);
  useEffect(() => {
    let on = true;
    const go = () => getWeather().then((x) => on && setW(x), () => on && setW(null));
    go();
    const t = setInterval(go, 600_000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, []);
  return w;
}
