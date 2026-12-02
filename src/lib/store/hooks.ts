import { TypedUseSelectorHook, useDispatch, useSelector, useStore } from "react-redux";
import type { AppDispatch, AppStore, RootState } from "./index";

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppStore = () => useStore() as AppStore;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
