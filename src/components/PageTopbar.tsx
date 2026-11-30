import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import type { PageId } from '../types/knight';

export const PageTopbar: React.FC<{
  title: string;
  backTo?: PageId;
  right?: React.ReactNode;
}> = ({ title, backTo = 'dashboard', right }) => {
  const { navigate } = useKnight();

  return (
    <div className="page-topbar">
      <button
        type="button"
        className="page-back"
        aria-label="Back"
        onClick={() => navigate(backTo)}
      >
        <ArrowLeft size={18} />
      </button>
      <h1 className="page-title">{title}</h1>
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {right}
      </div>
    </div>
  );
};
