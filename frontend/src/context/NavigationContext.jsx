import React, { createContext, useContext, useState } from 'react';

const NavigationContext = createContext(null);

export function NavigationProvider({ children }) {
  const [currentFloor, setCurrentFloor] = useState(1);
  const [wheelchair, setWheelchair] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceLang, setVoiceLang] = useState('en-US');
  const [currentRoute, setCurrentRoute] = useState(null);
  const [selectedFrom, setSelectedFrom] = useState(null);
  const [selectedTo, setSelectedTo] = useState(null);
  const [multiDestinations, setMultiDestinations] = useState([]);

  const clearRoute = () => {
    setCurrentRoute(null);
    setSelectedFrom(null);
    setSelectedTo(null);
  };

  return (
    <NavigationContext.Provider
      value={{
        currentFloor, setCurrentFloor,
        wheelchair, setWheelchair,
        voiceActive, setVoiceActive,
        voiceLang, setVoiceLang,
        currentRoute, setCurrentRoute,
        selectedFrom, setSelectedFrom,
        selectedTo, setSelectedTo,
        multiDestinations, setMultiDestinations,
        clearRoute,
      }}
    >
      {children}
    </NavigationContext.Provider>
  );
}

export const useNavigation = () => useContext(NavigationContext);
