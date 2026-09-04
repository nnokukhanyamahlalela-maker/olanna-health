import React, { createContext, useContext } from "react";

const NavySurfaceContext = createContext(false);

export function NavySurfaceProvider({
  children,
  onNavy,
}: {
  children: React.ReactNode;
  onNavy: boolean;
}) {
  return (
    <NavySurfaceContext.Provider value={onNavy}>
      {children}
    </NavySurfaceContext.Provider>
  );
}

export function useIsOnNavySurface(): boolean {
  return useContext(NavySurfaceContext);
}