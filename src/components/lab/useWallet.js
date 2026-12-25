"use client";
import { useEffect, useState } from "react";
import { getSavedPhone } from "@/utils/userPhone";
import { fetchWalletLedger } from "@/utils/walletLedger";

const KEY = "tbx_wallet_bal"; // same 2-minute cache as HomeNavbar

// Wallet balance of a shopper whose number is saved on this device, else null.
export default function useWallet() {
  const [balance, setBalance] = useState(null);
  useEffect(() => {
    const phone = getSavedPhone();
    if (phone.length !== 10) return;
    let alive = true;
    let cached = null;
    try {
      const c = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (c && c.p === phone && Date.now() - c.t < 120000) cached = { balance: Number(c.v) || 0 };
    } catch {
      /* storage blocked */
    }
    (cached ? Promise.resolve(cached) : fetchWalletLedger(phone))
      .then((l) => {
        if (!alive) return;
        setBalance(l.balance || 0);
        if (cached) return;
        try {
          sessionStorage.setItem(KEY, JSON.stringify({ v: l.balance || 0, p: phone, t: Date.now() }));
        } catch {
          /* storage blocked */
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return balance;
}
