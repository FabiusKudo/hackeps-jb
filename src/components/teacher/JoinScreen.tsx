"use client";

import QRCode from "qrcode";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

// Projector screen: big join code + QR + URL.
export function JoinScreen({ code, title }: { code: string; title?: string }) {
  const [url, setUrl] = useState("");
  const [qr, setQr] = useState("");

  useEffect(() => {
    const u = `${window.location.origin}/play/${code}`;
    QRCode.toDataURL(u, { margin: 1, width: 480 })
      .catch(() => "")
      .then((dataUrl) => {
        setUrl(u);
        setQr(dataUrl);
      });
  }, [code]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center gap-8 px-4 py-10 text-center">
      {title && <p className="text-lg text-muted-foreground">{title}</p>}
      <div>
        <p className="text-xl text-muted-foreground">Join with code</p>
        <p
          className="font-mono text-7xl font-bold tracking-widest sm:text-9xl"
          aria-label={`Join code ${code.split("").join(" ")}`}
        >
          {code}
        </p>
      </div>
      {qr ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimise
        <img
          src={qr}
          alt={`QR code to join session ${code}`}
          className="size-64 rounded-xl border bg-white p-2 sm:size-80"
        />
      ) : (
        <div className="size-64 animate-pulse rounded-xl bg-muted sm:size-80" />
      )}
      <p className="break-all font-mono text-lg">{url || `…/play/${code}`}</p>
      <Button size="lg" render={<Link href={`/teacher/${code}`} />}>
        Open class dashboard
      </Button>
    </main>
  );
}
