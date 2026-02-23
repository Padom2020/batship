"use client";
import React from "react";
import { setAllowed } from "@stellar/freighter-api";

export interface ConnectButtonProps {
  label: string;
  isHigher?: boolean;
}

export function ConnectButton({ label }: ConnectButtonProps) {
  return (
    <button
      className={`bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded`}
      onClick={() => {
        try {
          setAllowed();
        } catch (e) {
          // best-effort: if setAllowed isn't available at runtime, ignore
          // the runtime will surface problems via console for debugging.
          // eslint-disable-next-line no-console
          console.warn("setAllowed call failed:", e);
        }
      }}
    >
      {label}
    </button>
  );
}
