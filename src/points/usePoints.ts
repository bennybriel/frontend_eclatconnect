import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { POINTS_CHANGED, PointsMe, pointsApi } from './api';

/* The signed-in user's points, for the header menu and the account page.
   null while loading or when the server has no points yet (the menus then hide the balance). */
export const usePoints = (): PointsMe | null => {
  const { user } = useAuth();
  const [me, setMe] = useState<PointsMe | null>(null);

  useEffect(() => {
    if (!user) {
      setMe(null);
      return;
    }
    let live = true;
    const load = () =>
      pointsApi
        .me()
        .then(r => live && setMe(r && typeof r.balance === 'number' ? r : null))
        .catch(() => live && setMe(null));
    load();
    window.addEventListener(POINTS_CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(POINTS_CHANGED, load);
    };
  }, [user]);

  return me;
};
