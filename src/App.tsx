import { UpdateNotice } from './components/UpdateNotice';
import { publicShops, publicListings, allPublicShops } from './utils/publicShops';
import { canWorkRemotely, isRemote, isRemoteArea } from './utils/remote';
import { dedupePublicShops, sortMyProviders } from './utils/primaryProvider';
import { inArea, tidyLocations } from './utils/areas';
import { AUTH_TAB_KEY, activateAccount, activationTokenFromUrl } from './utils/activation';
import React, { Suspense, useState, useEffect, useRef } from 'react';
import { lazyPage } from './utils/lazyPage';
import { ensureScrollable } from './utils/scrollLock';
import { PageErrorBoundary } from './components/PageErrorBoundary';
import { useAuth } from './context/AuthContext';
import { request } from './api/client';
import { Category, Location, Provider, Listing, ServiceRequest, RequestResponse, NotificationItem, Favorite, User } from './types';

// Components
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AppPrompt } from './components/AppPrompt';
import { rememberCategories } from './pages/admin/shopCategory';
import { PointsPopper } from './points/PointsPopper';
import { useActivityPing } from './utils/activity';
import { Toast, ToastNotice } from './components/Toast';
import { SignInPromptModal } from './components/SignInPromptModal';

// Pages
import { HomePage } from './pages/HomePage';
import { DirectoryPage } from './pages/DirectoryPage';
import { RequestsPage } from './pages/RequestsPage';
import { PostRequestPage, RETURN_TO_KEY } from './pages/PostRequestPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SignInGate } from './components/SignInGate';
import { Access, WORKSPACE_TAB_KEY, accessFor, homeFor, roleOf } from './utils/access';
import { FILTER_PAGES, NOT_FOUND, isNewSale, buildUrl, filtersFrom, isDynamicPage, pageFor, pathFor, sectionPageFor, seoFor, titleFor } from './routing';
import { HOME_JSONLD } from './seo/homeData';
import { SITE_ORIGIN, breadcrumbs, setSeo } from './seo/seo';
import { recordRecent } from './utils/recent';

// Modals
import { ListingDetailsModal } from './pages/ListingDetailsModal';
import { ShopPage } from './pages/ShopPage';
import { ListingPage } from './pages/ListingPage';
import { useChat } from './chat/ChatContext';
import { RespondModal } from './pages/RespondModal';
import { ReportModal } from './pages/ReportModal';
import { ReviewModal, ReviewTarget } from './pages/ReviewModal';
import { canSaveFavourite } from './utils/favorites';
import { soldIfMet } from './utils/requestState';

// Pages most visitors never open on their first visit load on demand, so the first page arrives sooner
const MyRequestsPage = lazyPage(() => import('./pages/MyRequestsPage').then(m => ({ default: m.MyRequestsPage })));
const ResponsesPage = lazyPage(() => import('./pages/ResponsesPage').then(m => ({ default: m.ResponsesPage })));
const MyReviewsPage = lazyPage(() => import('./pages/MyReviewsPage').then(m => ({ default: m.MyReviewsPage })));
const FavouritesPage = lazyPage(() => import('./pages/FavouritesPage').then(m => ({ default: m.FavouritesPage })));
const VendorWorkspacePage = lazyPage(() => import('./pages/VendorWorkspacePage').then(m => ({ default: m.VendorWorkspacePage })));
const ProviderApplicationPage = lazyPage(() => import('./pages/ProviderApplicationPage').then(m => ({ default: m.ProviderApplicationPage })));
const NewListingPage = lazyPage(() => import('./pages/NewListingPage').then(m => ({ default: m.NewListingPage })));
const NotificationsPage = lazyPage(() => import('./pages/NotificationsPage').then(m => ({ default: m.NotificationsPage })));
const AccountPage = lazyPage(() => import('./pages/AccountPage').then(m => ({ default: m.AccountPage })));
const AuthPage = lazyPage(() => import('./pages/AuthPage').then(m => ({ default: m.AuthPage })));
const AdminDashboardPage = lazyPage(() => import('./pages/admin/AdminDashboardPage').then(m => ({ default: m.AdminDashboardPage })));
const PrivacyPolicyPage = lazyPage(() => import('./pages/legal/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const BecomeProviderPage = lazyPage(() => import('./pages/BecomeProviderPage').then(m => ({ default: m.BecomeProviderPage })));
const MessagesPage = lazyPage(() => import('./pages/MessagesPage').then(m => ({ default: m.MessagesPage })));
const RewardsPage = lazyPage(() => import('./pages/RewardsPage').then(m => ({ default: m.RewardsPage })));
const AmbassadorPage = lazyPage(() => import('./pages/AmbassadorPage').then(m => ({ default: m.AmbassadorPage })));
const TermsOfServicePage = lazyPage(() => import('./pages/legal/TermsOfServicePage').then(m => ({ default: m.TermsOfServicePage })));

export const App: React.FC = () => {
  const { user, token, isAuthenticated, isAdmin, refreshUser } = useAuth();
  // Tells the server this person is using the app (for the admin's active-users count)
  useActivityPing(user?.id);

  // The page comes from the address bar (see routing.ts), so links, refresh and Back all work
  const [page, setPage] = useState<string>(() => pageFor(window.location.pathname));
  // The address itself, so /listing/a -> /listing/b (same page, new id) shows the new item
  const [pathKey, setPathKey] = useState<string>(window.location.pathname);

  // Global taxonomy & data
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(false);
  const [myProviders, setMyProviders] = useState<Provider[]>([]);
  // True only once /me/providers has answered. Until then an empty list means "not known yet",
  // not "no shop": the dashboard must never create a shop on that guess (it made duplicates)
  const [myProvidersLoaded, setMyProvidersLoaded] = useState(false);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [myRequests, setMyRequests] = useState<ServiceRequest[]>([]);
  const [responses, setResponses] = useState<RequestResponse[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Favourites state (persisted across sessions for logged-in users)
  const [favoritesList, setFavoritesList] = useState<Favorite[]>([]);
  const [favoritesMap, setFavoritesMap] = useState<Record<string, boolean>>({});
  /* On sign-in only the saved ids are loaded (GET /me/favorites/ids, small and fast on mobile data);
     the full list loads when the Saved page opens or after a change */
  const [favIdsCount, setFavIdsCount] = useState(0);
  const [favListLoaded, setFavListLoaded] = useState(false);
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);

  // Admin Data
  const [adminOverview, setAdminOverview] = useState<any>(null);
  const [adminProviders, setAdminProviders] = useState<Provider[]>([]);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [adminRoles, setAdminRoles] = useState<any[]>([]);
  const [adminPermissions, setAdminPermissions] = useState<any[]>([]);
  const [adminActivityLogs, setAdminActivityLogs] = useState<any[]>([]);
  const [adminWhatsappLogs, setAdminWhatsappLogs] = useState<any[]>([]);
  const [adminReports, setAdminReports] = useState<any[]>([]);
  // The server refused this sign-in's admin requests (403)
  const [adminRefused, setAdminRefused] = useState(false);
  // The users list failed on the server (not "no users"): the Users tab says so
  const [adminUsersFailed, setAdminUsersFailed] = useState(false);

  // Search and filter state
  // Search filters start from the address too, e.g. /artisans?q=tailor&area=...&category=...
  const initialFilters = filtersFrom(FILTER_PAGES.includes(pageFor(window.location.pathname)) ? window.location.search : '');
  const [q, setQ] = useState(initialFilters.q);
  const [locationFilter, setLocationFilter] = useState(initialFilters.area);
  const [categoryFilter, setCategoryFilter] = useState(initialFilters.category);

  // Modals state
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [respondingTo, setRespondingTo] = useState<ServiceRequest | null>(null);
  const [reportingItem, setReportingItem] = useState<any | null>(null);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);

  // Toast feedback
  const [notice, setNotice] = useState<ToastNotice | null>(null);

  const showToast = (text: string, type: 'info' | 'success' | 'error' = 'info') => {
    setNotice({ text, type });
  };

  // Initial Taxonomy fetch
  useEffect(() => {
    request<Category[]>('/public/categories').then(c => { setCategories(c); rememberCategories((Array.isArray(c) ? c : []).map(x => x.name)); }).catch(() => {});
    // One entry per area: the server lists some areas twice (see utils/areas.ts)
    request<Location[]>('/public/locations').then(d => setLocations(tidyLocations(d))).catch(() => {});
  }, []);

  // Sync notifications count & user-specific data
  const refreshUserData = async () => {
    if (!isAuthenticated) {
      setMyProviders([]);
      setMyProvidersLoaded(false);
      setMyListings([]);
      setMyRequests([]);
      setResponses([]);
      setNotifications([]);
      setUnreadCount(0);
      setFavoritesList([]);
      setFavoritesMap({});
      setFavIdsCount(0);
      setFavListLoaded(false);
      return;
    }

    try {
      const [provs, reqs, notes, resps, favs] = await Promise.all([
        request<Provider[]>('/me/providers').catch(() => null),
        request<ServiceRequest[]>('/me/requests').catch(() => []),
        request<NotificationItem[]>('/me/notifications').catch(() => []),
        request<RequestResponse[]>('/me/responses').catch(() => []),
        request<any>('/me/favorites/ids').catch(() => null),
      ]);

      if (Array.isArray(provs)) {
        setMyProviders(sortMyProviders(provs));
        setMyProvidersLoaded(true);
      }
      setMyRequests(reqs);
      setNotifications(notes);
      setUnreadCount(notes.filter(n => !n.read_at).length);
      setResponses(resps);
      const ids: string[] | null = Array.isArray(favs)
        ? favs.map((x: any) => (typeof x === 'string' ? x : x?.item_id || x?.listing_id || x?.id)).filter(Boolean)
        : Array.isArray(favs?.ids)
        ? favs.ids
        : null;
      if (ids) {
        const map: Record<string, boolean> = {};
        ids.forEach(id => (map[id] = true));
        setFavoritesMap(map);
        setFavIdsCount(ids.length);
        setFavListLoaded(false);
      } else loadFavoritesList();

      if (provs && provs.length > 0) {
        request<Listing[]>('/me/listings').then(setMyListings).catch(() => []);
      }
    } catch {}
  };

  const loadFavoritesList = () =>
    request<Favorite[]>('/me/favorites')
      .then(list => {
        setFavoritesList(list);
        setFavListLoaded(true);
        const map: Record<string, boolean> = {};
        list.forEach(f => {
          if (f.item_id) map[f.item_id] = true;
          if (f.listing_id) map[f.listing_id] = true;
        });
        setFavoritesMap(map);
      })
      .catch(() => {});

  const handleToggleFavorite = async (item: any) => {
    if (!isAuthenticated) {
      setShowSignInPrompt(true);
      return;
    }

    if (!canSaveFavourite(item)) {
      showToast('This one cannot be saved yet. You can still chat with them or share it.', 'info');
      return;
    }
    const itemId = String(item.id || item.item_id);
    const currentlyFav = !!favoritesMap[itemId];

    // Optimistic UI update
    setFavoritesMap(prev => ({ ...prev, [itemId]: !currentlyFav }));

    try {
      const res = await request<{ is_favorite: boolean; message: string }>('/me/favorites/toggle', 'POST', {
        item_id: itemId,
        item_title: item.name || item.title,
        item_type: item.kind || item.type || 'PRODUCT',
        item_price: item.price || item.budget,
        item_location: item.location,
        item_image_url: item.image_url || (item.images ? item.images.split(',')[0] : undefined),
        provider_name: item.provider_name,
        phone: item.phone,
        whatsapp: item.whatsapp,
        description: item.description,
      });

      setFavoritesMap(prev => ({ ...prev, [itemId]: res.is_favorite }));
      showToast(res.message, res.is_favorite ? 'success' : 'info');

      // Refresh favourites list
      loadFavoritesList();
    } catch (err: any) {
      setFavoritesMap(prev => ({ ...prev, [itemId]: currentlyFav }));
      // 409: the server cannot save this kind of item yet (shops, pre-owned posts)
      showToast(err?.status === 409 ? 'This one cannot be saved yet. You can still chat with them or share it.' : err?.message || 'Could not save. Try again.', 'error');
    }
  };

  const handleRemoveFavorite = async (itemId: string) => {
    setFavoritesMap(prev => ({ ...prev, [itemId]: false }));
    setFavoritesList(prev => prev.filter(f => f.item_id !== itemId));
    try {
      await request(`/me/favorites/${itemId}`, 'DELETE');
      showToast('Removed from favourites', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
      request<Favorite[]>('/me/favorites').then(setFavoritesList).catch(() => {});
    }
  };

  useEffect(() => {
    refreshUserData();
  }, [isAuthenticated, user?.id]);

  // The Saved page needs the full list (names, photos, prices)
  useEffect(() => {
    if (page === 'Favourites' && isAuthenticated && !favListLoaded) loadFavoritesList();
  }, [page, isAuthenticated, favListLoaded]);

  // Load catalog items based on current page
  const loadCatalogData = async (override?: { q?: string; location_id?: string; category_id?: string }) => {
    // Personal pages need a signed-in user; they show their own sign-in prompt otherwise
    const personalPages = ['My Requests', 'Responses', 'Notifications', 'Vendor Workspace', 'Vendor Dashboard'];
    if (!isAuthenticated && personalPages.includes(page)) {
      return;
    }
    setLoadingCatalog(true);
    try {
      const activeQ = override?.q !== undefined ? override.q : q;
      const activeLoc = override?.location_id !== undefined ? override.location_id : locationFilter;
      const activeCat = override?.category_id !== undefined ? override.category_id : categoryFilter;

      const params = new URLSearchParams();
      if (activeQ) params.set('q', activeQ);
      // The area is filtered here, not by the server: an area can have two ids on the server,
      // and the server only matches one, so shops saved under the other copy went missing
      const byArea = (list: any): any[] => (Array.isArray(list) ? list : []).filter(it => inArea(it, activeLoc || ''));
      if (activeCat) params.set('category_id', activeCat);

      const qs = params.toString() ? `?${params.toString()}` : '';

      if (page === 'Businesses') {
        const data = await publicShops('BUSINESS', params);
        setItems(byArea(dedupePublicShops(data)).filter((p: any) => p.type === 'BUSINESS'));
      } else if (page === 'Professionals' || page === 'Artisans') {
        const data = await publicShops('ARTISAN', params);
        setItems(byArea(dedupePublicShops(data)).filter((p: any) => p.type === 'PROFESSIONAL'));
      } else if (page === 'Products') {
        // Brand-new things people listed as a personal sale are products, not used items
        const [data, sales] = await Promise.all([
          publicListings('PRODUCT', params),
          request<any[]>(`/public/requests?request_type=PREOWNED_SALE${qs ? `&${params.toString()}` : ''}`).catch(() => []),
        ]);
        setItems(byArea([...data, ...(Array.isArray(sales) ? sales : []).filter(isNewSale).map(soldIfMet)]));
      } else if (page === 'Pre-owned') {
        const [preownedReqs, usedListings] = await Promise.all([
          request<any[]>(`/public/requests?request_type=PREOWNED_SALE${qs ? `&${params.toString()}` : ''}`).catch(() => []),
          request<any[]>(`/public/listings?kind=PRODUCT&q=used${activeCat ? `&category_id=${activeCat}` : ''}`).catch(() => []),
        ]);
        setItems(byArea([...(Array.isArray(preownedReqs) ? preownedReqs : []).filter(r => !isNewSale(r)).map(soldIfMet), ...usedListings]));
      } else if (page === 'Remote Work') {
        // Freelancers who take jobs online: artisans and service businesses, from anywhere (no area filter)
        const data = await allPublicShops(params);
        setItems(dedupePublicShops(data).filter((p: any) => isRemote(p) && canWorkRemotely(p)));
      } else if (page === 'Services') {
        const data = await publicListings('SERVICE', params);
        setItems(byArea(data));
      } else if (page === 'Requests') {
        // The default list leaves out met product and service requests, so ask for those as well:
        // they stay on the board under "Done through ECLAT CONNECT" as proof that deals happen here.
        const [open, met] = await Promise.all([
          request<any[]>(`/public/requests${qs}`),
          request<any[]>(`/public/requests?status=FULFILLED${qs ? `&${params.toString()}` : ''}`).catch(() => []),
        ]);
        const seen = new Set<string>();
        const all = [...(Array.isArray(open) ? open : []), ...(Array.isArray(met) ? met : [])].filter(r => r && !seen.has(r.id) && seen.add(r.id));
        setItems(byArea(all).filter((r: any) => r.request_type !== 'PREOWNED_SALE'));
      } else if (page === 'My Requests') {
        const data = await request('/me/requests');
        setMyRequests(data);
      } else if (page === 'Responses') {
        const data = await request('/me/responses');
        setResponses(data);
      } else if (page === 'Notifications') {
        const data = await request('/me/notifications');
        setNotifications(data);
        setUnreadCount(data.filter((n: any) => !n.read_at).length);
      } else if (page === 'Vendor Workspace' || page === 'Vendor Dashboard') {
        const [provs, lists, openReqs] = await Promise.all([
          request<Provider[]>('/me/providers').catch(() => null),
          request<Listing[]>('/me/listings').catch(() => []),
          request<ServiceRequest[]>('/public/requests').catch(() => []),
        ]);
        if (Array.isArray(provs)) {
        setMyProviders(sortMyProviders(provs));
        setMyProvidersLoaded(true);
      }
        setMyListings(lists);
        setItems(openReqs);
      } else if (page === 'Admin' && isAdmin) {
        // A 403 on the core admin lists means this sign-in has no admin access on the server
        // (usually a role given after they signed in): say so instead of empty screens.
        let refused = 0;
        const noteRefused = (fallback: any) => (e: any) => {
          if (e?.status === 403 || e?.status === 401) refused += 1;
          return fallback;
        };
        const [overview, provs, us, rls, perms, acts, wa, reps] = await Promise.all([
          request('/admin/overview').catch(noteRefused(null)),
          request('/admin/providers').catch(noteRefused([])),
          request('/admin/users').then(
            r => {
              setAdminUsersFailed(false);
              return r;
            },
            e => {
              setAdminUsersFailed(!(e?.status === 403 || e?.status === 401));
              return noteRefused([])(e);
            }
          ),
          request('/admin/roles').catch(() => []),
          request('/admin/permissions').catch(() => []),
          request('/admin/activity-logs').catch(() => []),
          request('/admin/whatsapp-logs').catch(() => []),
          request('/admin/reports').catch(() => []),
        ]);
        setAdminOverview(overview);
        // A deleted shop (a spare copy an admin removed) is kept by the server for its history only
        let adminRows: any[] = Array.isArray(provs) ? provs.filter((p: any) => p?.status !== 'DELETED') : [];
        // The server sends at most 200 shops here, whatever is asked (22 December: 172 approved,
        // only 146 of them in the list). Approved shops it leaves out are added from the public
        // lists, which load in full, so no approved shop disappears from Admin.
        if (Array.isArray(provs) && provs.length >= 200) {
          try {
            const have = new Set(adminRows.map((p: any) => String(p.id)));
            const pub = (await Promise.all([publicShops('BUSINESS').catch(() => []), publicShops('ARTISAN').catch(() => [])])).flat();
            for (const p of pub) {
              if (!p?.id || have.has(String(p.id))) continue;
              have.add(String(p.id));
              adminRows.push({ ...p, status: 'APPROVED', category_name: p.category_name || p.category, from_public_list: true });
            }
          } catch {
            // the 200 the server sent still show
          }
        }
        setAdminProviders(Array.isArray(provs) ? adminRows : provs);
        setAdminUsers(us);
        setAdminRoles(rls);
        setAdminPermissions(perms);
        setAdminActivityLogs(acts);
        setAdminWhatsappLogs(wa);
        setAdminReports(reps);
        setAdminRefused(refused >= 2);
      }
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoadingCatalog(false);
    }
  };

  const handleResetFilters = () => {
    setQ('');
    setLocationFilter('');
    setCategoryFilter('');
    loadCatalogData({ q: '', location_id: '', category_id: '' });
  };

  // Also reload once sign-in is confirmed: personal pages (workspace, my requests…) skip loading
  // until then, so opening or refreshing them directly would otherwise leave them empty
  useEffect(() => {
    loadCatalogData();
  }, [page, locationFilter, categoryFilter, isAuthenticated]);

  // Email confirmation links (?activate=TOKEN, or /activate?token=). Someone already signed in
  // (a new vendor or artisan) goes back to their dashboard with the checklist updated; otherwise
  // to sign in. If the link fails, they land on "Activate with a code" with the reason.
  useEffect(() => {
    const activateToken = activationTokenFromUrl();
    if (!activateToken) return;
    activateAccount(activateToken)
      .then(async res => {
        if (localStorage.getItem('token')) {
          await refreshUser();
          const me = await request<User>('/me').catch(() => null);
          showToast('Your email is confirmed.', 'success');
          handleNavigate(me && (me.role === 'VENDOR' || me.role === 'ARTISAN') ? 'Vendor Workspace' : 'Home', { replace: true });
          return;
        }
        showToast(res?.message || 'Your email is confirmed. You can sign in now.', 'success');
        handleNavigate('Auth', { replace: true });
      })
      .catch(err => {
        try {
          sessionStorage.setItem(AUTH_TAB_KEY, 'activate');
        } catch {
          // private browsing
        }
        showToast(
          `${err?.message || 'That confirmation link did not work.'} Copy the activation code under the button in the same email and paste it here, or tap Resend.`,
          'error'
        );
        handleNavigate('Auth', { replace: true });
      });
    // Runs once, on the first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back and Forward: show the page, filters and open listing that the address describes
  useEffect(() => {
    const handlePopState = () => {
      const nextPage = pageFor(window.location.pathname);
      setPage(nextPage);
      setPathKey(window.location.pathname);
      if (FILTER_PAGES.includes(nextPage)) {
        const f = filtersFrom(window.location.search);
        setQ(f.q);
        setLocationFilter(f.area);
        setCategoryFilter(f.category);
      }
      const openId = new URLSearchParams(window.location.search).get('open');
      if (openId) pendingOpenId.current = openId;
      else setSelectedItem(null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Older or alternative addresses (/privacy, /login, /professionals...) switch to the official one,
  // so every page has exactly one address
  useEffect(() => {
    if (page === NOT_FOUND || isDynamicPage(page)) return;
    const official = pathFor(page);
    if (window.location.pathname !== official) {
      window.history.replaceState(window.history.state, '', official + window.location.search);
    }
    // Only for the address the visitor arrived on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The browser tab names the page, e.g. "Artisans · ECLAT CONNECT"
  useEffect(() => {
    // Shop and listing pages name the tab after the shop or item themselves
    if (isDynamicPage(page)) return;
    const seo = seoFor(page);
    const isSection = ['Businesses', 'Products', 'Artisans', 'Services', 'Pre-owned', 'Requests', 'Remote Work'].includes(page);
    setSeo({
      title: seo.title,
      description: seo.description,
      path: seo.path,
      noindex: seo.noindex,
      jsonLd:
        page === 'Home'
          ? HOME_JSONLD
          : isSection
            ? [
                { '@context': 'https://schema.org', '@type': 'CollectionPage', name: seo.title, description: seo.description, url: `${SITE_ORIGIN}${seo.path}` },
                breadcrumbs([
                  { name: 'Home', path: '/' },
                  { name: titleFor(page).replace(' · ECLAT CONNECT', ''), path: seo.path },
                ]),
              ]
            : null,
    });
  }, [page]);

  // Keep the address in step with the search filters, without adding history entries per keystroke
  useEffect(() => {
    if (!FILTER_PAGES.includes(page)) return;
    const open = new URLSearchParams(window.location.search).get('open') || undefined;
    const url = buildUrl(pathFor(page), { q: q.trim() || undefined, area: locationFilter, category: categoryFilter, open });
    if (url !== window.location.pathname + window.location.search) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [page, q, locationFilter, categoryFilter]);

  // Listing links: /businesses?open=<id> opens that listing once the section has loaded
  const pendingOpenId = useRef<string | null>(new URLSearchParams(window.location.search).get('open'));
  useEffect(() => {
    const id = pendingOpenId.current;
    // Requests open in their own sheet on the Requests page (/requests?open=<id>)
    if (page === 'Requests') {
      pendingOpenId.current = null;
      return;
    }
    if (!id || loadingCatalog || items.length === 0) return;
    const found = items.find(it => String(it.id) === id);
    if (found) setSelectedItem(found);
    pendingOpenId.current = null;
  }, [items, loadingCatalog]);

  /** Opens a listing and gives it its own address, so it can be shared and Back closes it */
  const openItem = (item: any) => {
    setSelectedItem(item);
    recordRecent(item);
    if (!item?.id) return;
    // A freelancer opened from Remote work stays on Remote work, so closing returns there
    const section = page === 'Remote Work' ? 'Remote Work' : sectionPageFor(item);
    const keepFilters = pathFor(section) === pathFor(page);
    const url = buildUrl(pathFor(section), {
      q: keepFilters ? q.trim() || undefined : undefined,
      area: keepFilters ? locationFilter : undefined,
      category: keepFilters ? categoryFilter : undefined,
      open: String(item.id),
    });
    window.history.pushState({ eclatModal: true }, '', url);
  };

  /** Closes the listing: steps back if opening it added a history entry, otherwise tidies the address */
  const closeItem = () => {
    if (window.history.state?.eclatModal) {
      window.history.back();
      return;
    }
    setSelectedItem(null);
    const params = new URLSearchParams(window.location.search);
    if (params.has('open')) {
      params.delete('open');
      const qs = params.toString();
      window.history.replaceState(window.history.state, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
    }
  };

  /** Shows a page and puts its address in the address bar (see routing.ts) */
  const handleNavigate = (targetPage: string, options: { replace?: boolean; keepFilters?: boolean } = {}) => {
    setSelectedItem(null);
    // A path such as /shop/<id> or /listing/<id> opens that page directly
    const isPath = targetPage.startsWith('/');
    const nextPage = isPath ? pageFor(targetPage) : targetPage;
    // Leaving a list page starts the next one fresh: a category or search picked on Businesses
    // (say "Others") must not carry over and leave Requests, Artisans or Products looking empty
    if (!options.keepFilters && FILTER_PAGES.includes(page) && nextPage !== page) {
      setQ('');
      setCategoryFilter('');
      setLocationFilter('');
    }
    setPage(nextPage);
    const url = isPath ? targetPage : pathFor(targetPage);
    setPathKey(url.split('?')[0]);
    if (url !== window.location.pathname + window.location.search) {
      if (options.replace) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    ensureScrollable();
  };

  // Every "Chat now" button opens chats and sends visitors to sign in through this
  const { registerNavigator } = useChat();
  useEffect(() => {
    registerNavigator(target => handleNavigate(target), showToast);
  });

  // Header search: search the section the visitor is browsing, otherwise Products.
  // Clears category and area filters so a new keyword search starts fresh.
  const handleHeaderSearch = (searchQ: string) => {
    const searchableSections = ['Businesses', 'Products', 'Professionals', 'Artisans', 'Services', 'Pre-owned', 'Requests', 'Remote Work'];
    const target = searchableSections.includes(page) ? page : 'Products';
    setQ(searchQ);
    setCategoryFilter('');
    setLocationFilter('');
    if (target === page) {
      // Same page: filters may not change, so load the results directly
      loadCatalogData({ q: searchQ, category_id: '', location_id: '' });
    } else {
      handleNavigate(target, { keepFilters: true });
    }
  };

  // ---- Access: who may open which page (src/utils/access.ts) ----
  const role = roleOf(user);
  // Signed in, but the account is still loading: do not judge access yet
  const authResolving = Boolean(token) && !user;
  // Sign in opened by someone already signed in goes to their own home. Only when they
  // arrived signed in (or while loading), so the sign-in and welcome flows are not cut short.
  const authEntryRef = useRef<{ page: string; state: 'in' | 'loading' | 'out' }>({ page: '', state: 'out' });
  if (authEntryRef.current.page !== page) {
    authEntryRef.current = { page, state: user ? 'in' : authResolving ? 'loading' : 'out' };
  }
  // Admins who also run a shop may open their vendor page (null while their shops load)
  const adminOwnShop: boolean | null | undefined =
    role !== 'ADMIN' ? undefined : !myProvidersLoaded ? null : myProviders.some(p => !['REJECTED', 'DELETED'].includes(String(p.status)));
  const access: Access = authResolving
    ? { kind: 'ok' }
    : page === 'Auth'
      ? user && authEntryRef.current.state !== 'out'
        ? { kind: 'redirect', to: homeFor(role) }
        : { kind: 'ok' }
      : accessFor(page, role, adminOwnShop);
  useEffect(() => {
    if (access.kind !== 'redirect') return;
    if (access.notice) showToast(access.notice, 'info');
    // The old "edit provider profile" page now lives in the dashboard's profile tab
    if (page === 'Provider Application' && access.to === 'Vendor Workspace') {
      try {
        sessionStorage.setItem(WORKSPACE_TAB_KEY, 'settings');
      } catch {
        // the dashboard opens on its overview instead
      }
    }
    handleNavigate(access.to, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, role, authResolving, access.kind]);
  // The page actually shown: none while being redirected or replaced by a gate
  const shownPage = access.kind === 'ok' ? page : '__gated__';

  // The vendor and artisan dashboard has its own sidebar, top bar and phone tab bar
  // Dashboards with their own sidebar hide the site header and phone menu
  const isPortalPage = shownPage === 'Vendor Workspace' || shownPage === 'Vendor Dashboard' || (shownPage === 'Admin' && isAdmin);

  return (
    <>
      {!isPortalPage && (
      <Header
        currentPage={page}
        onNavigate={handleNavigate}
        onSearch={handleHeaderSearch}
        unreadCount={unreadCount}
      />
      )}

      <main className={isPortalPage ? 'main-content is-portal' : 'main-content'}>
        <Toast notice={notice} onClose={() => setNotice(null)} />
        <UpdateNotice />

        <PageErrorBoundary resetKey={shownPage}>
        <Suspense
          fallback={
            <div className="page-loading" role="status">
              <span className="page-loading-spinner" aria-hidden="true" />
              Loading…
            </div>
          }
        >

        {/* Gates from the access table: sign in, or become a provider */}
        {access.kind === 'signin' && <SignInGate page={page} title={access.title} text={access.text} onNavigate={handleNavigate} />}
        {access.kind === 'become-provider' && <BecomeProviderPage onNavigate={handleNavigate} onToast={showToast} />}

        {/* 1. Home Module */}
        {shownPage === 'Home' && (
          <HomePage
            categories={categories}
            locations={locations}
            selectedCategory={categoryFilter}
            onSelectCategory={catId => setCategoryFilter(catId)}
            onNavigate={handleNavigate}
            onSearch={(searchQ, catId, locId) => {
              // A homepage search replaces any earlier filters, so old ones never linger
              setQ(searchQ || '');
              setCategoryFilter(catId || '');
              setLocationFilter(locId || '');
            }}
            onSelectItem={openItem}
            favorites={favoritesMap}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {/* 2. Directory Modules (Businesses, Products, Artisans, Services, Pre-owned) */}
        {['Businesses', 'Products', 'Professionals', 'Artisans', 'Services', 'Pre-owned', 'Remote Work'].includes(shownPage) && (
          <DirectoryPage
            pageTitle={shownPage === 'Professionals' || shownPage === 'Artisans' ? 'Campus Artisans' : shownPage === 'Pre-owned' ? 'Pre-owned Items' : shownPage === 'Remote Work' ? 'Remote Work' : page}
            items={items}
            categories={categories}
            locations={locations}
            q={q}
            locationFilter={locationFilter}
            categoryFilter={categoryFilter}
            onSearchChange={setQ}
            onLocationChange={setLocationFilter}
            onCategoryChange={setCategoryFilter}
            onFilterSubmit={loadCatalogData}
            onResetFilters={handleResetFilters}
            onSelectItem={openItem}
            onNavigate={handleNavigate}
            favorites={favoritesMap}
            onToggleFavorite={handleToggleFavorite}
            loading={loadingCatalog}
          />
        )}

        {/* 3. Public Service Requests Feed */}
        {shownPage === 'Requests' && (
          <RequestsPage
            requests={items}
            categories={categories}
            locations={locations}
            q={q}
            locationFilter={locationFilter}
            categoryFilter={categoryFilter}
            onSearchChange={setQ}
            onLocationChange={setLocationFilter}
            onCategoryChange={setCategoryFilter}
            onFilterSubmit={loadCatalogData}
            onResetFilters={handleResetFilters}
            onNavigate={handleNavigate}
            onRespondToRequest={setRespondingTo}
            loading={loadingCatalog}
          />
        )}

        {/* 4. Post What I Need (Request Wizard & Pre-owned Sales/Requests) */}
        {(shownPage === 'Post What I Need' || shownPage === 'Post Pre-owned Request' || shownPage === 'Post Product Request' || shownPage === 'Post Service Request' || shownPage === 'Sell Pre-owned Item') && (
          <PostRequestPage
            categories={categories}
            locations={locations}
            currentPage={shownPage}
            defaultMode={
              shownPage === 'Sell Pre-owned Item'
                ? 'PREOWNED_SALE'
                : shownPage === 'Post Pre-owned Request'
                ? 'PREOWNED_REQUEST'
                : shownPage === 'Post Product Request'
                ? 'PRODUCT'
                : 'SERVICE'
            }
            initialLookingForPreowned={shownPage === 'Post Pre-owned Request'}
            onSuccess={() => {
              refreshUserData();
              handleNavigate('My Requests');
            }}
            onToast={showToast}
            onNavigate={handleNavigate}
          />
        )}

        {/* 5. My Requests Activity */}
        {shownPage === 'My Requests' && (
          <MyRequestsPage
            requests={myRequests}
            onRefresh={() => {
              request<ServiceRequest[]>('/me/requests').then(setMyRequests);
            }}
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}

        {/* 6. Quotes / Responses Received */}
        {shownPage === 'Responses' && (
          <ResponsesPage
            responses={responses}
            onNavigate={handleNavigate}
            onReviewProvider={setReviewTarget}
          />
        )}

        {/* Connect Points: balance, streak, ways to earn, rewards, league and history */}
        {shownPage === 'Rewards' && <RewardsPage onNavigate={handleNavigate} onToast={showToast} />}

        {/* Ambassador programme: landing and application, or the ambassador's own dashboard */}
        {shownPage === 'Ambassador' && <AmbassadorPage onNavigate={handleNavigate} onToast={showToast} />}

        {/* 6b. My Customer Reviews */}
        {shownPage === 'My Reviews' && (
          <MyReviewsPage
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}

        {/* 6c. My Saved Favourites */}
        {shownPage === 'Favourites' && (
          <FavouritesPage
            favorites={favoritesList}
            onRemoveFavorite={handleRemoveFavorite}
            onSelectItem={openItem}
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}

        {/* 7. Vendor Workspace & Dashboard Portal */}
        {(shownPage === 'Vendor Workspace' || shownPage === 'Vendor Dashboard') && (
          <VendorWorkspacePage
            myProviders={myProviders}
            providersLoaded={myProvidersLoaded}
            myListings={myListings}
            openRequests={items}
            categories={categories}
            locations={locations}
            unreadCount={unreadCount}
            notifications={notifications}
            onRefresh={() => {
              refreshUserData();
              loadCatalogData();
            }}
            onNavigate={handleNavigate}
            onRespondToRequest={setRespondingTo}
            onToast={showToast}
          />
        )}

        {/* 8. Provider Application (Register / Edit Profile) */}
        {shownPage === 'Provider Application' && (
          <ProviderApplicationPage
            categories={categories}
            locations={locations}
            existingProvider={myProviders[0] || null}
            onSuccess={() => {
              refreshUserData();
              handleNavigate('Vendor Workspace');
            }}
            onToast={showToast}
            onNavigate={handleNavigate}
          />
        )}

        {/* 9. Publish New Listing */}
        {shownPage === 'New Listing' && (
          <NewListingPage
            categories={categories}
            locations={locations}
            myProviders={myProviders}
            onSuccess={() => {
              refreshUserData();
              handleNavigate('Vendor Workspace');
            }}
            onToast={showToast}
            onNavigate={handleNavigate}
          />
        )}

        {/* 10. Notifications Center */}
        {shownPage === 'Notifications' && (
          <NotificationsPage
            notifications={notifications}
            provider={myProviders[0] || null}
            onRefresh={refreshUserData}
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}

        {/* 10b. Messages: inbox and chats */}
        {shownPage === 'Messages' && <MessagesPage onNavigate={handleNavigate} onToast={showToast} />}

        {/* 11. User Account & Dashboard */}
        {shownPage === 'Account' && (
          <AccountPage
            myProviders={myProviders}
            myRequestsCount={myRequests.length}
            unreadCount={unreadCount}
            favoritesCount={favListLoaded ? favoritesList.length : favIdsCount}
            quotesCount={responses.length}
            locations={locations}
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}

        {/* 12. Authentication & Onboarding */}
        {shownPage === 'Auth' && (
          <AuthPage
            onSuccess={(signedInUser, chosenTarget) => {
              refreshUserData();
              // The welcome flow picked where to go next
              if (chosenTarget) {
                handleNavigate(chosenTarget);
                return;
              }
              // Return visitors to what they were doing before signing in
              let target = 'Home';
              try {
                const returnTo = sessionStorage.getItem(RETURN_TO_KEY);
                if (returnTo) {
                  target = returnTo;
                  sessionStorage.removeItem(RETURN_TO_KEY);
                }
              } catch {}
              // Vendors and artisans go to their workspace, which guides them through setup
              if (target === 'Home' && signedInUser && ['VENDOR', 'ARTISAN'].includes(signedInUser.role)) {
                target = 'Vendor Workspace';
              }
              handleNavigate(target);
            }}
            onToast={showToast}
          />
        )}

        {/* 13. Administrator Console */}
        {shownPage === 'Admin' && isAdmin && (
          <AdminDashboardPage
            overviewData={adminOverview}
            providers={adminProviders}
            users={adminUsers}
            usersFailed={adminUsersFailed}
            roles={adminRoles}
            permissions={adminPermissions}
            activityLogs={adminActivityLogs}
            whatsappLogs={adminWhatsappLogs}
            reports={adminReports}
            accessRefused={adminRefused}
            categories={categories}
            locations={locations}
            unreadCount={unreadCount}
            loading={loadingCatalog}
            onRefresh={loadCatalogData}
            onNavigate={handleNavigate}
            onToast={showToast}
          />
        )}

        {/* 14. Legal Documents: Privacy Policy & Terms of Service */}
        {shownPage === 'Privacy Policy' && (
          <PrivacyPolicyPage onNavigate={handleNavigate} />
        )}
        {shownPage === 'Terms of Service' && (
          <TermsOfServicePage onNavigate={handleNavigate} />
        )}
        {shownPage === 'Shop' && <ShopPage key={pathKey} onNavigate={handleNavigate} onToast={showToast} onReport={item => setReportingItem(item)} />}
        {shownPage === 'Listing' && (
          <ListingPage
            key={pathKey}
            onNavigate={handleNavigate}
            onToast={showToast}
            onReport={item => setReportingItem(item)}
            isFavorite={itemId => Boolean(favoritesMap[itemId])}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {shownPage === NOT_FOUND && <NotFoundPage onNavigate={handleNavigate} />}
        </Suspense>
        </PageErrorBoundary>
      </main>

      {/* Reusable Modals */}
      {selectedItem && (
        <ListingDetailsModal
          item={selectedItem}
          isFavorite={selectedItem ? Boolean(favoritesMap[selectedItem.id] || favoritesMap[selectedItem.item_id]) : false}
          onToggleFavorite={handleToggleFavorite}
          related={items.filter(it => sectionPageFor(it) === sectionPageFor(selectedItem))}
          onSelectRelated={openItem}
          onClose={closeItem}
          onReport={item => {
            closeItem();
            setReportingItem(item);
          }}
          onToast={showToast}
          onNavigate={(target: string) => {
            // Leave the pop-up for another page: replace its history entry rather than stepping
            // back first, so Back from the new page returns to the list
            const fromModal = !!window.history.state?.eclatModal;
            setSelectedItem(null);
            handleNavigate(target, { replace: fromModal });
          }}
        />
      )}

      {/* Visitor Sign-In Prompt for Favourites */}
      <SignInPromptModal
        isOpen={showSignInPrompt}
        onClose={() => setShowSignInPrompt(false)}
        onSignIn={() => {
          setShowSignInPrompt(false);
          handleNavigate('Auth');
        }}
        onRegister={() => {
          setShowSignInPrompt(false);
          handleNavigate('Auth');
        }}
      />

      {respondingTo && (
        <RespondModal
          serviceRequest={respondingTo}
          myProviders={myProviders}
          onClose={() => setRespondingTo(null)}
          onSuccess={() => {
            setRespondingTo(null);
            refreshUserData();
          }}
          onToast={showToast}
        />
      )}

      {reportingItem && (
        <ReportModal
          item={reportingItem}
          onClose={() => setReportingItem(null)}
          onSignIn={() => {
            setReportingItem(null);
            handleNavigate('Auth');
          }}
          onToast={showToast}
        />
      )}

      {reviewTarget && (
        <ReviewModal
          target={reviewTarget}
          onClose={() => setReviewTarget(null)}
          onSuccess={() => {
            setReviewTarget(null);
            refreshUserData();
          }}
          onToast={showToast}
        />
      )}

      {/* Public Footer (hidden when inside full Portal layout) */}
      {!isPortalPage && (
        <Footer onNavigate={handleNavigate} areas={locations.map(l => l.area).filter(a => a && !isRemoteArea(a)) as string[]} />
      )}

      {/* Docked Mobile Bottom Navigation Bar (Visible on mobile viewports) */}
      {!isPortalPage && <MobileBottomNav currentPage={page} onNavigate={handleNavigate} />}

      {/* Install the app / turn on message alerts */}
      <AppPrompt onToast={showToast} />
      {/* "+20 Connect Points" whenever points arrive */}
      <PointsPopper onNavigate={handleNavigate} />
    </>
  );
};
