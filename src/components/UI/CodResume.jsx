"use client";
// They asked for Cash on Delivery and left the waiting screen: keep looking for
// the team's answer on any page, and show it when it comes. In the bag the
// waiting screen itself comes back.
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { askCodAnswer, clearCodPending, codScreen, readCodPending, saveCodPending } from "@/utils/codPending";

const CodRequest = dynamic(() => import("./CodApproval").then((m) => m.CodRequest), { ssr: false });
const OrderSuccessCard = dynamic(() => import("./OrderSuccessCard"), { ssr: false });

export default function CodResume() {
  const pathname = usePathname();
  const [show, setShow] = useState(null); // { stage: "wait" | "no" | "yes", ask }
  const quiet = pathname.startsWith("/manage-orders");

  const settle = (a, ask) => {
    clearCodPending();
    setShow({ stage: a, ask });
  };

  useEffect(() => {
    if (quiet) return;
    let timer;
    let off = false;
    const look = async () => {
      const ask = readCodPending();
      if (!ask || ask.switched) return;
      if (!codScreen.open && !document.hidden) {
        const a = await askCodAnswer(ask.oid, ask.phone);
        if (off || codScreen.open) return;
        if (a !== "wait") return settle(a, ask);
      }
      timer = setTimeout(look, 20000);
    };
    const first = setTimeout(() => {
      const ask = readCodPending();
      if (ask && !ask.switched && pathname === "/bag" && !codScreen.open) return setShow({ stage: "wait", ask });
      look();
    }, 0);
    return () => {
      off = true;
      clearTimeout(first);
      clearTimeout(timer);
    };
  }, [pathname, quiet]);

  if (!show || quiet) return null;
  const { stage, ask } = show;
  const orderUrl = `/profile/${ask.phone}/orders/${encodeURIComponent(ask.oid)}`;
  if (stage === "yes")
    return (
      <OrderSuccessCard
        {...ask.ctx}
        onTrack={() => window.location.assign(orderUrl)}
        onClose={() => setShow(null)}
      />
    );
  return (
    <CodRequest
      stage={stage}
      order={ask}
      onAnswer={(a) => settle(a, ask)}
      onAdvance={() => {
        if (stage === "wait") saveCodPending({ ...ask, switched: true });
        window.location.assign("/bag?checkout=1");
      }}
      onLater={() => window.location.assign(orderUrl)}
      onClose={() => setShow(null)}
    />
  );
}
