"use client";

import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  appName: string;
};

export function Button({ appName, onClick, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      onClick={(event) => {
        onClick?.(event);
        window.alert(`Hello from your ${appName} app!`);
      }}
    />
  );
}
