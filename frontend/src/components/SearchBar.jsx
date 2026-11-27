import React from 'react';
import { Search, X } from 'lucide-react';
import './SearchBar.css';

export default function SearchBar({ value, onChange, placeholder = 'Search...', onClear }) {
  return (
    <div className="searchbar">
      <Search size={18} className="searchbar__icon" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="searchbar__input"
      />
      {value && (
        <button className="searchbar__clear" onClick={onClear || (() => onChange(''))} aria-label="Clear">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
