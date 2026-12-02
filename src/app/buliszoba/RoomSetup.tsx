"use client";

import { useState } from "react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import setup from "@/lib/store/setupSlice";
import game from "@/lib/store/gameSlice";
import SetupClient from "../setup/SetupClient";

export default function RoomSetup() {
  const [store] = useState(() => configureStore({ reducer: { setup, game } }));
  return <Provider store={store}><SetupClient roomMode /></Provider>;
}
