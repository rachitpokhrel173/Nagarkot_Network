"use client";
import { useEffect, useState } from "react";
import { issueFormToken } from "@/app/(site)/actions";

/** Fetches a signed timing token for public forms once the form is on screen. */
export function useFormToken() {
  const [token, setToken] = useState("");
  useEffect(() => {
    let live = true;
    issueFormToken().then((t) => live && setToken(t), () => {});
    return () => {
      live = false;
    };
  }, []);
  return token;
}
