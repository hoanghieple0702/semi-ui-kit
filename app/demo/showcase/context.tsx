"use client";

import { createContext, useContext } from "react";
import type { Order } from "./data";

export interface Showcase {
  orders: Order[];
  /** Replaces the list (delete, undo, create): shared by the overview and the orders page. */
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  /** Opens the create-order form, mounted once in the shell. */
  createOrder: () => void;
  /** Region numbers shown on the page. */
  marks: boolean;
}

export const ShowcaseContext = createContext<Showcase | null>(null);

export function useShowcase(): Showcase {
  const value = useContext(ShowcaseContext);
  if (!value) throw new Error("useShowcase outside the showcase layout");
  return value;
}
