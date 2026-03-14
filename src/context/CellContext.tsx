import React, { createContext, useContext, useState, useEffect } from 'react';
import { Firestore } from 'firebase/firestore';
import { rusororoDb, tabaDb } from '../lib/firebase';

type Cell = {
  id: string;
  name: string;
  db: Firestore;
};

interface CellContextType {
  activeCell: Cell;
  cells: Cell[];
  setActiveCell: (cellId: string) => void;
}

const cells: Cell[] = [
  { id: 'rusororo', name: 'Rusororo Village', db: rusororoDb },
  { id: 'taba', name: 'Taba Village', db: tabaDb },
];

const CellContext = createContext<CellContextType | undefined>(undefined);

export function CellProvider({ children }: { children: React.ReactNode }) {
  const [activeCellId, setActiveCellId] = useState(() => {
    return localStorage.getItem('activeCellId') || 'rusororo';
  });

  const activeCell = cells.find(c => c.id === activeCellId) || cells[0];

  useEffect(() => {
    localStorage.setItem('activeCellId', activeCellId);
  }, [activeCellId]);

  const setActiveCell = (cellId: string) => {
    setActiveCellId(cellId);
  };

  return (
    <CellContext.Provider value={{ activeCell, cells, setActiveCell }}>
      {children}
    </CellContext.Provider>
  );
}

export function useCell() {
  const context = useContext(CellContext);
  if (context === undefined) {
    throw new Error('useCell must be used within a CellProvider');
  }
  return context;
}
