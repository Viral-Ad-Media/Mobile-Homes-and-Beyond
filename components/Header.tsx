"use client";
import Link from "next/link";
import { useState } from "react";
import Logo from "./Logo";
import type { MenuItem } from "@/lib/content";



export default function Header({ menu }: { menu: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="Mobile Homes & Beyond home">
          <Logo />
        </Link>
        <button
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen(!open)}
        >
          <span className="sr-only">Menu</span>
          <span aria-hidden="true">{open ? "✕" : "☰"}</span>
        </button>
        <nav id="site-nav" className={`site-nav${open ? " open" : ""}`}>
          <ul>
            {menu.map((m) => (
              <li key={m.href + m.label} className={m.children?.length ? "has-children" : undefined}>
                <Link href={m.href} onClick={() => setOpen(false)}>
                  {m.label}
                </Link>
                {m.children?.length ? (
                  <ul className="sub-menu">
                    {m.children.map((c) => (
                      <li key={c.href + c.label}>
                        <Link href={c.href} onClick={() => setOpen(false)}>
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
