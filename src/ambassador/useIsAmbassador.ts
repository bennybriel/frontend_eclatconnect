import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ambassadorApi } from './api';

/* For the header menu: is this user an ambassador? (asked once per sign-in) */
export const useIsAmbassador = (): boolean => {
  const { user } = useAuth();
  const [yes, setYes] = useState(false);
  useEffect(() => {
    if (!user) return setYes(false);
    const key = `eclat_amb_${user.id}`;
    try {
      const cached = sessionStorage.getItem(key);
      if (cached) return setYes(cached === '1');
    } catch {
      // private browsing
    }
    ambassadorApi
      .me()
      .then(() => true)
      .catch(() => false)
      .then(ok => {
        setYes(ok);
        try {
          sessionStorage.setItem(key, ok ? '1' : '0');
        } catch {
          // private browsing
        }
      });
  }, [user]);
  return yes;
};

