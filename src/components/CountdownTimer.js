'use client';

import React, { useState, useEffect } from 'react';

export default function CountdownTimer({ endTime, onExpire }) {
  const [timeLeft, setTimeLeft] = useState('');
  const [isEndingSoon, setIsEndingSoon] = useState(false);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const difference = new Date(endTime) - new Date();
      
      if (difference <= 0) {
        setTimeLeft('CLOSED');
        setIsExpired(true);
        setIsEndingSoon(false);
        if (onExpire) onExpire();
        return;
      }

      setIsExpired(false);

      const hours = Math.floor(difference / (1000 * 60 * 60));
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);

      // Warning when less than 2 minutes are remaining
      if (difference <= 2 * 60 * 1000) {
        setIsEndingSoon(true);
      } else {
        setIsEndingSoon(false);
      }

      const formattedHours = hours.toString().padStart(2, '0');
      const formattedMinutes = minutes.toString().padStart(2, '0');
      const formattedSeconds = seconds.toString().padStart(2, '0');

      setTimeLeft(`${formattedHours}:${formattedMinutes}:${formattedSeconds}`);
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(interval);
  }, [endTime, onExpire]);

  if (isExpired) {
    return <span className="badge badge-closed">Closed</span>;
  }

  return (
    <span 
      className={isEndingSoon ? 'badge badge-live' : 'badge badge-active'}
      style={{ 
        fontWeight: 'bold', 
        fontSize: '1rem', 
        padding: '0.4rem 0.8rem',
        fontFamily: 'var(--font-mono)' 
      }}
    >
      ⏱️ {timeLeft} {isEndingSoon && '🔥'}
    </span>
  );
}
