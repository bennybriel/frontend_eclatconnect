import { roleNamesOf } from '../utils/userRoles';
import { canWorkRemotely, hasRemoteLine, noteRemoteField, serverHasRemoteField, setRemoteLine } from '../utils/remote';
import { numberInTextProblem } from '../chat/offPlatform';
import { CommunityCard } from '../components/CommunityCard';
import { communityKind } from './admin/vendorCommunity';
import { addressToSave, keptLocationId, placeOf } from '../utils/areas';
import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  Box,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Globe,
  Hourglass,
  Images,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Lightbulb,
  Lock,
  LogOut,
  MapPin,
  ImagePlus,
  ShieldCheck,
  Megaphone,
  MessagesSquare,
  Menu,
  MessageCircle,
  MessageSquareQuote,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Tag,
  Trash2,
  UserRound,
  Wrench,
  X,
  Gift,
} from 'lucide-react';
import { RegType, joinRegistration, registrationProblem, splitRegistration } from '../utils/registration';
import { VendorOverview } from './vendor/VendorOverview';
import { VendorRewards } from './vendor/VendorRewards';
import { VendorInsights } from './vendor/VendorInsights';
import '../styles/vendor.css';
import { Provider, Listing, ServiceRequest, Category, Location, ListingKind, Review, AvailabilityStatus, NotificationItem } from '../types';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../chat/ChatContext';
import { request } from '../api/client';
import { ImageUpload, photoPickerWasLost } from '../components/ImageUpload';
import { ProfileFixes } from './vendor/ProfileFixes';
import { ProfileHeader } from './vendor/ProfileHeader';
import { DESC_MIN_CHARS, DESC_MIN_WORDS, descriptionWords, isFillerDescription } from '../utils/profileQuality';
import { MultiImageUpload } from '../components/MultiImageUpload';
import { EclatLogo } from '../components/EclatLogo';
import { QuickShopSetup } from '../components/QuickShopSetup';
import { SuspendedScreen } from './vendor/SuspendedScreen';
import { WORKSPACE_TAB_KEY } from '../utils/access';
import {
  RequiredKey,
  daysLeft,
  deadlineDate,
  needsCompletion,
  isSuspendedIncomplete,
  requiredItems,
  completionItems,
  SUPPORT_EMAIL,
  SUPPORT_WHATSAPP,
} from '../utils/providerProgress';
import '../styles/flows.css';
import '../styles/auth.css';
import { CategorySelect } from '../components/CategorySelect';
import { ContactNotice } from '../components/ContactNotice';
import { AvailabilityBadge } from '../components/AvailabilityBadge';

interface VendorWorkspacePageProps {
  myProviders: Provider[];
  /** The server has answered /me/providers; an empty list before that is not "no shop" */
  providersLoaded?: boolean;
  myListings: Listing[];
  openRequests: ServiceRequest[];
  categories: Category[];
  locations: Location[];
  unreadCount?: number;
  notifications?: NotificationItem[];
  onRefresh: () => void;
  onNavigate: (page: string) => void;
  onRespondToRequest: (req: ServiceRequest) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const VendorWorkspacePage: React.FC<VendorWorkspacePageProps> = ({
  myProviders,
  providersLoaded = false,
  myListings,
  openRequests: allOpenRequests,
  categories,
  locations,
  unreadCount = 0,
  notifications = [],
  onRefresh,
  onNavigate,
  onRespondToRequest,
  onToast,
}) => {
  const { user, logout, isAdmin } = useAuth();
  // In-app messages, once the backend has them
  const { unread: chatUnread, setPendingChat, openChat } = useChat();

  // Portal Navigation Tabs: Dashboard is the primary portal home
  const [activeTab, setActiveTab] = useState<'dashboard' | 'products' | 'services' | 'projects' | 'upload' | 'leads' | 'reviews' | 'settings' | 'preowned' | 'enquiries' | 'insights' | 'messages' | 'help' | 'rewards'>(() => {
    // Opened from an old "edit my profile" link: start on the profile form
    try {
      if (sessionStorage.getItem(WORKSPACE_TAB_KEY) === 'settings') {
        sessionStorage.removeItem(WORKSPACE_TAB_KEY);
        return 'settings';
      }
    } catch {
      // private browsing
    }
    return 'dashboard';
  });

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'HIDDEN'>('ALL');

  // Phone menu, and the provider's own requests (what they need) for the overview
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [myRequests, setMyRequests] = useState<ServiceRequest[]>([]);
  const [quotesReceived, setQuotesReceived] = useState(0);
  useEffect(() => {
    request<ServiceRequest[]>('/me/requests')
      .then(d => setMyRequests(Array.isArray(d) ? d : []))
      .catch(() => setMyRequests([]));
    request<any[]>('/me/responses')
      .then(d => setQuotesReceived(Array.isArray(d) ? d.length : 0))
      .catch(() => setQuotesReceived(0));
  }, []);
  // Quotes this shop sent, with their chat and whether the customer replied
  const [sentQuotes, setSentQuotes] = useState<SentQuote[]>([]);
  useEffect(() => {
    request<any[]>('/me/sent-responses')
      .then(d => setSentQuotes(Array.isArray(d) ? d.map(toSentQuote) : []))
      .catch(() => setSentQuotes([]));
  }, []);
  const quoteByRequest = new Map(sentQuotes.filter(q => q.requestId).map(q => [q.requestId as string, q]));
  const openQuoteChat = async (q: SentQuote) => {
    if (q.conversationId) {
      setPendingChat(q.conversationId);
      goPage('Messages');
      return;
    }
    await openChat({ about_type: 'QUOTE', about_id: q.id, recipient_id: q.customerId || null }, { onToast });
  };
  const mySales = myRequests.filter(r => r.request_type === 'PREOWNED_SALE' && r.status !== 'REMOVED');
  const reloadMyRequests = () =>
    request<ServiceRequest[]>('/me/requests')
      .then(d => setMyRequests(Array.isArray(d) ? d : []))
      .catch(() => {});
  const handleSaleAvailability = async (id: string, next: AvailabilityStatus) => {
    try {
      await request(`/requests/${id}/availability`, 'PATCH', { availability_status: next });
      onToast(next === 'SOLD' ? 'Marked as sold' : next === 'RESERVED' ? 'Marked as reserved' : 'Marked as available', 'success');
      reloadMyRequests();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };
  const [saleToRemove, setSaleToRemove] = useState<ServiceRequest | null>(null);
  const [removingSale, setRemovingSale] = useState(false);
  const handleRemoveSale = async () => {
    if (!saleToRemove) return;
    setRemovingSale(true);
    try {
      await request(`/requests/${saleToRemove.id}/close`, 'PATCH');
      onToast('Listing removed', 'success');
      setSaleToRemove(null);
      reloadMyRequests();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setRemovingSale(false);
    }
  };
  const myOpenRequestCount = myRequests.filter(r => r.request_type !== 'PREOWNED_SALE' && (!r.status || r.status === 'OPEN')).length;

  // Reviews State
  const [providerReviews, setProviderReviews] = useState<Review[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewFilterRating, setReviewFilterRating] = useState<'ALL' | number>('ALL');

  // Primary Provider
  const primaryProvider = myProviders[0] || null;
  // An artisan's dashboard is about skills and services, a vendor's about products. The person's
  // role decides (an admin may have changed it); the page's own type only when the role does not say.
  const roleNames = roleNamesOf(user);
  const isArtisan = roleNames.includes('ARTISAN') ? true : roleNames.includes('VENDOR') ? false : primaryProvider?.type === 'PROFESSIONAL';
  const isApproved = primaryProvider?.status === 'APPROVED' && primaryProvider?.active !== false;

  // Plain-language explanation of where the provider's application stands
  const providerStatus = primaryProvider?.status;
  const statusNotice =
    needsCompletion(primaryProvider, user)
      ? {
          title: 'Finish your profile',
          badge: 'Profile incomplete',
          text: 'Your profile will not be reviewed until every required item is filled in. Customers cannot find you until it is approved.',
        }
      : providerStatus === 'MORE_INFO'
      ? {
          title: 'More information needed',
          badge: 'Action needed',
          text: 'The ECLAT CONNECT team needs a little more information before approving your profile. Check your notifications for details, then update your profile.',
        }
      : providerStatus === 'REJECTED'
      ? {
          title: 'Application not approved',
          badge: 'Not approved',
          text: 'Your profile was not approved. Check your notifications for the reason. You can update your profile or contact support@eclatconnect.com.',
        }
      : providerStatus === 'APPROVED' && primaryProvider?.active === false
      ? primaryProvider?.inactive_reason === 'DORMANT'
        ? {
            title: 'Your shop is hidden for now',
            badge: 'Inactive',
            text: 'Your shop is approved, but it was hidden because it was not used for 30 days. It shows to customers again as soon as you are active.',
          }
        : primaryProvider?.inactive_reason === 'ADMIN'
        ? {
            title: 'Hidden by the ECLAT CONNECT team',
            badge: 'Hidden',
            text: 'Your shop is approved, but our team has hidden it from customers for now. Contact support@eclatconnect.com if you think this is a mistake.',
          }
        : {
            title: 'Approved, not visible yet',
            badge: 'Not visible yet',
            text: 'Your shop is approved, but customers cannot see it yet. If this lasts more than a day, contact support@eclatconnect.com.',
          }
      : providerStatus === 'SUSPENDED'
      ? {
          title: 'Profile paused',
          badge: 'Paused',
          text: 'Your profile is currently not visible to customers. Please contact support@eclatconnect.com for help.',
        }
      : {
          title: 'Your profile is being reviewed',
          badge: 'Under review',
          text:
            isArtisan
              ? 'We check every artisan before they go live and will email you when you are approved. Then you can add services and past work, and customers can find you.'
              : 'We check every shop before it goes live and will email you when you are approved. Then you can add products, and customers can find you.',
        };

  // New Item Upload Form State
  const [itemKind, setItemKind] = useState<ListingKind>('PRODUCT');
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [priceOnRequest, setPriceOnRequest] = useState(false);
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemCustomCategory, setItemCustomCategory] = useState('');
  // A new item starts in the shop's own area
  const [itemLocationId, setItemLocationId] = useState(keptLocationId(primaryProvider?.location_id));
  const [itemLocationText, setItemLocationText] = useState('');
  const [itemImageUrl, setItemImageUrl] = useState('');
  const [itemImages, setItemImages] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Edit Item Modal State
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [editKind, setEditKind] = useState<ListingKind>('PRODUCT');
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editPriceOnRequest, setEditPriceOnRequest] = useState(false);
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editCustomCategory, setEditCustomCategory] = useState('');
  const [editLocationId, setEditLocationId] = useState('');
  const [editLocationText, setEditLocationText] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editImages, setEditImages] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'HIDDEN'>('ACTIVE');
  const [editAvailabilityStatus, setEditAvailabilityStatus] = useState<AvailabilityStatus>('AVAILABLE');
  const [isUpdating, setIsUpdating] = useState(false);

  // Profile Settings Form State
  const [profileName, setProfileName] = useState(primaryProvider?.name || (isArtisan ? user?.name || '' : ''));
  const [profileDescription, setProfileDescription] = useState(isFillerDescription(primaryProvider?.description) ? '' : primaryProvider?.description || '');
  const [profilePhone, setProfilePhone] = useState(primaryProvider?.phone || user?.phone || '');
  const [profileWhatsapp, setProfileWhatsapp] = useState(primaryProvider?.whatsapp || primaryProvider?.phone || user?.phone || '');
  const [profileLocation, setProfileLocation] = useState(primaryProvider?.location || '');
  const [profileLandmark, setProfileLandmark] = useState(primaryProvider?.landmark || '');
  const [profileCategoryId, setProfileCategoryId] = useState(primaryProvider?.category_id || '');
  const [profileCustomCategory, setProfileCustomCategory] = useState(primaryProvider?.custom_category || '');
  // Remote work: on when the description carries the line (or the server's setting says so)
  useEffect(() => noteRemoteField(primaryProvider ? [primaryProvider] : []), [primaryProvider]);
  const [profileOnline, setProfileOnline] = useState(hasRemoteLine(primaryProvider?.description) || (primaryProvider as any)?.works_remotely === true);
  const profileCategoryName = categories.find(c => c.id === profileCategoryId)?.name;
  const onlineAllowed = canWorkRemotely(
    { type: isArtisan ? 'PROFESSIONAL' : 'BUSINESS' },
    profileCategoryName && profileCategoryName.trim().toLowerCase() !== 'others' ? profileCategoryName : profileCustomCategory
  );
  const chooseOnline = (on: boolean) => {
    setProfileOnline(on);
    setProfileDescription(d => setRemoteLine(d, on));
  };
  const [profileLocationId, setProfileLocationId] = useState(keptLocationId(primaryProvider?.location_id));
  const [profileImageUrl, setProfileImageUrl] = useState(primaryProvider?.image_url || '');
  // CAC or SMEDAN: both are saved in cac_number (a SMEDAN number starts "SMEDAN ")
  const [profileRegType, setProfileRegType] = useState<RegType>(splitRegistration(primaryProvider?.cac_number).type);
  const [profileCac, setProfileCac] = useState(splitRegistration(primaryProvider?.cac_number).number);
  const descWords = descriptionWords(profileDescription);
  const descOk = profileDescription.trim().length >= DESC_MIN_CHARS && descWords >= DESC_MIN_WORDS && !isFillerDescription(profileDescription);
  const [profileCacDoc, setProfileCacDoc] = useState(primaryProvider?.cac_document_url || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // The profile usually arrives after this page opens (straight after sign-up, for one):
  // fill the form from it once it does, instead of keeping empty or made-up values.
  useEffect(() => {
    if (!primaryProvider) return;
    setProfileName(primaryProvider.name || user?.name || '');
    setProfileDescription(isFillerDescription(primaryProvider.description) ? '' : primaryProvider.description || '');
    setProfileOnline(hasRemoteLine(primaryProvider.description) || (primaryProvider as any).works_remotely === true);
    setProfilePhone(primaryProvider.phone || user?.phone || '');
    setProfileWhatsapp(primaryProvider.whatsapp || '');
    // Only a real address: old defaults like "Under G / LAUTECH, Ogbomoso" are not shown
    setProfileLocation(placeOf(primaryProvider).address);
    setProfileLandmark(primaryProvider.landmark || '');
    setProfileCategoryId(primaryProvider.category_id || '');
    setProfileCustomCategory(primaryProvider.custom_category || '');
    setProfileLocationId(keptLocationId(primaryProvider.location_id));
    setProfileImageUrl(primaryProvider.image_url || '');
    setProfileRegType(splitRegistration(primaryProvider.cac_number).type);
    setProfileCac(splitRegistration(primaryProvider.cac_number).number);
    setProfileCacDoc(primaryProvider.cac_document_url || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryProvider?.id]);

  // Opening the profile form at one field (from the checklist): scroll to it and focus it
  const [focusField, setFocusField] = useState<string | null>(null);
  // The phone closed the app while the gallery was open: bring them back to the photo and explain
  const [photoLost, setPhotoLost] = useState(false);
  useEffect(() => {
    if (photoPickerWasLost()) {
      setPhotoLost(true);
      setActiveTab('settings');
      setFocusField('vd-p-photo');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (activeTab !== 'settings' || !focusField) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(focusField);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const target = el.matches('input, textarea, select, button') ? el : el.querySelector<HTMLElement>('input, textarea, select, button');
        target?.focus({ preventScroll: true });
        el.classList.add('vd-flash');
        window.setTimeout(() => el.classList.remove('vd-flash'), 1600);
      }
      setFocusField(null);
    }, 80);
    return () => window.clearTimeout(t);
  }, [activeTab, focusField]);

  // Onboarding: what is still needed before review, and the deadline
  const draft = needsCompletion(primaryProvider, user);
  const required = primaryProvider ? requiredItems(primaryProvider, user, isArtisan) : [];
  const missing = required.filter(r => !r.done);
  // The 100% bar also counts the CAC or SMEDAN number (not needed for review)
  const completion = primaryProvider ? completionItems(primaryProvider, user, isArtisan) : [];
  const missingKeys = new Set(missing.map(m => m.key));
  const left = primaryProvider ? daysLeft(primaryProvider) : null;
  const deadline = primaryProvider ? deadlineDate(primaryProvider) : null;
  const needMark = (key: RequiredKey) =>
    (draft || (!isApproved && missingKeys.size > 0)) && missingKeys.has(key) ? <span className="vd-need">Needed for review</span> : null;

  const [resending, setResending] = useState(false);
  const resendConfirmation = async () => {
    if (!user?.email) {
      onToast('We could not find your email address. Please sign out and sign in again.', 'error');
      return;
    }
    setResending(true);
    try {
      const res = await request<{ message?: string }>('/auth/resend-activation', 'POST', { email: user.email });
      onToast(res?.message || `We sent a new confirmation link to ${user?.email || 'your email'}.`, 'success');
    } catch (err: any) {
      onToast(err.message || 'Could not send the email. Please try again in a few minutes.', 'error');
    } finally {
      setResending(false);
    }
  };

  // Delete confirmation
  const [itemToDelete, setItemToDelete] = useState<Listing | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load reviews received by vendor
  const loadProviderReviews = async () => {
    if (!primaryProvider) return;
    setLoadingReviews(true);
    try {
      const data = await request<Review[]>('/me/provider-reviews');
      setProviderReviews(data);
    } catch {
      try {
        const data = await request<Review[]>(`/public/providers/${primaryProvider.id}/reviews`);
        setProviderReviews(data);
      } catch {
        setProviderReviews([]);
      }
    } finally {
      setLoadingReviews(false);
    }
  };

  useEffect(() => {
    loadProviderReviews();
  }, [primaryProvider?.id]);

  // Metrics calculations
  const productListings = myListings.filter(l => l.kind === 'PRODUCT');
  const serviceListings = myListings.filter(l => l.kind === 'SERVICE');
  const projectListings = myListings.filter(l => l.kind === 'PROJECT');
  const productCount = productListings.length;
  const serviceCount = serviceListings.length;
  const projectCount = projectListings.length;
  const activeCount = myListings.filter(l => l.status === 'ACTIVE').length;
  const hiddenCount = myListings.filter(l => l.status === 'HIDDEN').length;

  const totalReviewsCount = providerReviews.length;
  const avgProviderRating = totalReviewsCount > 0
    ? (providerReviews.reduce((acc, r) => acc + r.rating, 0) / totalReviewsCount).toFixed(1)
    : (primaryProvider?.avg_rating && Number(primaryProvider.avg_rating) > 0 ? Number(primaryProvider.avg_rating).toFixed(1) : '5.0');

  // Filter listings
  const filteredListings = myListings.filter(item => {
    if (activeTab === 'products' && item.kind !== 'PRODUCT') return false;
    if (activeTab === 'services' && item.kind !== 'SERVICE') return false;
    if (activeTab === 'projects' && item.kind !== 'PROJECT') return false;
    if (filterStatus !== 'ALL' && item.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchDesc = (item.description || '').toLowerCase().includes(q);
      const matchCat = (item.category_name || '').toLowerCase().includes(q);
      if (!matchName && !matchDesc && !matchCat) return false;
    }
    return true;
  });

  // Open Edit Modal
  const handleOpenEdit = (item: Listing) => {
    if (!isApproved) {
      onToast('Your profile needs to be approved before you can update items, services, or projects.', 'error');
      return;
    }
    setEditingListing(item);
    setEditKind(item.kind);
    setEditName(item.name);
    setEditPrice(item.price ? String(item.price) : '');
    setEditPriceOnRequest(!item.price);
    setEditCategoryId(item.category_id || '');
    setEditCustomCategory(item.custom_category || '');
    setEditLocationId(keptLocationId(item.location_id));
    setEditLocationText(item.location || 'Ogbomoso');
    setEditImageUrl(item.image_url || '');
    setEditImages(item.images || item.image_url || '');
    setEditDescription(item.description || '');
    setEditStatus(item.status);
    setEditAvailabilityStatus(item.availability_status || 'AVAILABLE');
  };

  const handleUpdateItemAvailability = async (listingId: string, newStatus: AvailabilityStatus) => {
    try {
      await request(`/listings/${listingId}/availability`, 'PATCH', { availability_status: newStatus });
      const label = newStatus === 'SOLD' ? 'Sold' : newStatus === 'RESERVED' ? 'Reserved' : 'Available';
      onToast(`Item status set to: ${label}!`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  // Submit Upload Item
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApproved) {
      onToast('Your profile needs to be approved before you can upload or add items, services, or projects.', 'error');
      return;
    }
    if (!primaryProvider) {
      onToast('You must have an approved profile before publishing items', 'error');
      return;
    }
    if (!itemName.trim()) {
      onToast('Title is required', 'error');
      return;
    }
    { const bad = numberInTextProblem(itemName, itemDescription); if (bad) { onToast(bad, 'error'); return; } }

    const imageList = itemImages.split(',').map(s => s.trim()).filter(Boolean);
    const primaryImg = imageList[0] || itemImageUrl || undefined;

    setIsUploading(true);
    try {
      await request('/listings', 'POST', {
        provider_id: primaryProvider.id,
        kind: itemKind,
        name: itemName.trim(),
        price: priceOnRequest || !itemPrice ? null : Number(itemPrice),
        category_id: itemCategoryId || undefined,
        custom_category: itemCustomCategory.trim() || undefined,
        location_id: itemLocationId || undefined,
        location: addressToSave(itemLocationId, itemLocationText),
        image_url: primaryImg,
        images: itemImages || undefined,
        description: itemDescription.trim(),
      });

      const kindLabel = itemKind === 'PRODUCT' ? 'Product item' : itemKind === 'SERVICE' ? 'Service' : 'Project portfolio';
      onToast(`${kindLabel} added successfully to your catalog!`, 'success');
      setItemName('');
      setItemPrice('');
      setPriceOnRequest(false);
      setItemImageUrl('');
      setItemImages('');
      setItemDescription('');
      setItemCustomCategory('');
      onRefresh();
      setActiveTab(itemKind === 'PRODUCT' ? 'products' : itemKind === 'SERVICE' ? 'services' : 'projects');
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  // Submit Edit Item
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApproved) {
      onToast('Your profile needs to be approved before you can update items, services, or projects.', 'error');
      return;
    }
    if (!editingListing) return;
    if (!editName.trim()) {
      onToast('Title is required', 'error');
      return;
    }
    { const bad = numberInTextProblem(editName, editDescription); if (bad) { onToast(bad, 'error'); return; } }

    const editImageList = editImages.split(',').map(s => s.trim()).filter(Boolean);
    const primaryEditImg = editImageList[0] || editImageUrl || undefined;

    setIsUpdating(true);
    try {
      await request(`/listings/${editingListing.id}`, 'PUT', {
        kind: editKind,
        name: editName.trim(),
        price: editPriceOnRequest || !editPrice ? null : Number(editPrice),
        category_id: editCategoryId || undefined,
        custom_category: editCustomCategory.trim() || undefined,
        location_id: editLocationId || undefined,
        location: addressToSave(editLocationId, editLocationText),
        image_url: primaryEditImg,
        images: editImages || undefined,
        description: editDescription.trim(),
        status: editStatus,
      });

      if (editAvailabilityStatus !== editingListing.availability_status) {
        await request(`/listings/${editingListing.id}/availability`, 'PATCH', {
          availability_status: editAvailabilityStatus,
        });
      }

      onToast('✓ Updated successfully!', 'success');
      setEditingListing(null);
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  // Toggle Item Visibility (Active <-> Hidden)
  const handleToggleStatus = async (item: Listing) => {
    if (!isApproved) {
      onToast('Your profile needs to be approved before you can update items.', 'error');
      return;
    }
    const newStatus = item.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE';
    try {
      await request(`/listings/${item.id}`, 'PATCH', { status: newStatus });
      onToast(`Listing marked as ${newStatus}`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  // Delete Item
  const handleConfirmDelete = async () => {
    if (!isApproved) {
      onToast('Your profile needs to be approved before you can remove items.', 'error');
      return;
    }
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await request(`/listings/${itemToDelete.id}`, 'DELETE');
      onToast('✓ Item removed from your catalog', 'success');
      setItemToDelete(null);
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // The shop photo is saved the moment it uploads: on phones the page can reload while the
  // gallery is open, and people expected the photo to be kept without tapping Save at the bottom.
  // Only the photo changes: everything else is sent as the server already has it.
  const savePhotoNow = async (url: string) => {
    setProfileImageUrl(url);
    if (!primaryProvider || !url) return;
    try {
      await request(`/providers/${primaryProvider.id}`, 'PUT', {
        name: primaryProvider.name,
        description: primaryProvider.description || '',
        phone: primaryProvider.phone || '',
        whatsapp: primaryProvider.whatsapp || '',
        location: primaryProvider.location || undefined,
        landmark: primaryProvider.landmark || '',
        category_id: primaryProvider.category_id || undefined,
        custom_category: primaryProvider.custom_category || undefined,
        location_id: primaryProvider.location_id || undefined,
        image_url: url,
        cac_number: primaryProvider.cac_number || undefined,
        cac_document_url: primaryProvider.cac_document_url || undefined,
      });
      onToast('Photo saved.', 'success');
      onRefresh();
    } catch (err: any) {
      onToast(`${err?.message || 'The photo could not be saved.'} Tap Save at the bottom to try again.`, 'error');
    }
  };

  // Save Store Profile
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!primaryProvider) return;
    if (!profileName.trim()) {
      onToast('Store name is required', 'error');
      return;
    }
    { const bad = numberInTextProblem(profileName, profileDescription); if (bad) { onToast(bad, 'error'); return; } }
    const { value: cac, error: cacError } = joinRegistration(profileRegType, profileCac);
    if (cacError) {
      onToast(cacError, 'error');
      document.getElementById('vd-p-cac')?.focus();
      return;
    }

    setIsSavingProfile(true);
    try {
      await request(`/providers/${primaryProvider.id}`, 'PUT', {
        name: profileName.trim(),
        description: profileDescription.trim(),
        phone: profilePhone.trim(),
        whatsapp: profileWhatsapp.trim(),
        location: addressToSave(profileLocationId, profileLocation),
        landmark: profileLandmark.trim(),
        category_id: profileCategoryId || undefined,
        custom_category: profileCustomCategory.trim() || undefined,
        location_id: profileLocationId || undefined,
        // Remote work: the server's own setting once it has one; the description line works today
        ...(serverHasRemoteField() ? { works_remotely: onlineAllowed && profileOnline } : {}),
        image_url: profileImageUrl || undefined,
        cac_number: cac || undefined,
        cac_document_url: profileCacDoc || undefined,
        // Fix a page saved with the wrong type (artisans were saved as businesses before 10 Dec)
        ...((primaryProvider.type === 'PROFESSIONAL') !== isArtisan ? { type: isArtisan ? 'PROFESSIONAL' : 'BUSINESS' } : {}),
      });

      onToast(draft ? 'Saved. Your checklist is updated.' : 'Your profile is updated.', 'success');
      onRefresh();
      setActiveTab('dashboard');
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Leads: open requests from other people, excluding pre-owned items for sale.
  // Requests in the provider's own category are listed first and marked.
  const [onlyMatchingLeads, setOnlyMatchingLeads] = useState(false);
  const providerCategoryName = (primaryProvider?.category_name || primaryProvider?.category || primaryProvider?.custom_category || '')
    .trim()
    .toLowerCase();
  const isMatchingLead = (r: ServiceRequest): boolean =>
    Boolean(
      (primaryProvider?.category_id && r.category_id === primaryProvider.category_id) ||
        (providerCategoryName &&
          [r.category_name, r.category, r.custom_category].some(n => (n || '').trim().toLowerCase() === providerCategoryName))
    );
  const leadPool = allOpenRequests
    .filter(r => r.request_type !== 'PREOWNED_SALE' && (!r.status || r.status === 'OPEN') && r.customer_id !== user?.id)
    .sort((a, b) => Number(isMatchingLead(b)) - Number(isMatchingLead(a)));
  const matchingLeadCount = leadPool.filter(isMatchingLead).length;
  const openRequests = onlyMatchingLeads ? leadPool.filter(isMatchingLead) : leadPool;

  // A vendor or artisan whose shop does not exist yet: create it from the details they gave at
  // sign-up and open the dashboard (one short screen only if those details are missing)
  if (!primaryProvider) {
    if (!user) return null;
    // Still loading (or the load failed): wait, never create a shop on a guess
    if (!providersLoaded) {
      return (
        <section className="vd-card adm-soon" role="status" aria-busy="true" style={{ margin: '24px auto', maxWidth: 520, textAlign: 'center' }}>
          <p>Opening your dashboard…</p>
          <button type="button" className="vd-btn vd-btn-outline" onClick={onRefresh}>
            Taking long? Try again
          </button>
        </section>
      );
    }
    return (
      <QuickShopSetup
        user={user}
        role={isArtisan ? 'ARTISAN' : 'VENDOR'}
        categories={categories}
        onCreated={onRefresh}
        onNavigate={onNavigate}
        onToast={onToast}
      />
    );
  }

  // Suspended for missing the 14-day deadline: no dashboard tools, only how to get back
  if (isSuspendedIncomplete(primaryProvider)) {
    return (
      <SuspendedScreen
        provider={primaryProvider}
        userName={user?.name || ''}
        isArtisan={isArtisan}
        onSignOut={() => {
          logout();
          onToast('You are signed out', 'info');
          onNavigate('Home');
        }}
        onHome={() => onNavigate('Home')}
      />
    );
  }

  const onAdd = (asked: 'PRODUCT' | 'SERVICE' | 'PROJECT') => {
    if (!isApproved) {
      onToast(isArtisan ? 'Your profile needs to be approved before you can add your skills and past work.' : 'Your profile needs to be approved before you can add products.', 'error');
      return;
    }
    // Artisans offer skills, not products
    const kind = isArtisan && asked === 'PRODUCT' ? 'SERVICE' : asked;
    setItemKind(kind);
    setActiveTab('upload');
    setDrawerOpen(false);
  };
  const goTab = (tab: typeof activeTab) => {
    // Old links to the dashboard's Messages tab open the real Messages page
    if (tab === 'messages') {
      setDrawerOpen(false);
      onNavigate('Messages');
      return;
    }
    setActiveTab(tab);
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
  };
  /** Open the profile form at one field, from the checklist */
  const editField = (fieldId?: string) => {
    goTab('settings');
    if (fieldId) setFocusField(fieldId);
  };
  const goPage = (page: string) => {
    setDrawerOpen(false);
    onNavigate(page);
  };
  // The public page for this provider: /businesses?open=<id> or /artisans?open=<id>
  const openPublicProfile = () => {
    const url = `/${isArtisan ? 'artisans' : 'businesses'}?open=${encodeURIComponent(primaryProvider.id)}`;
    window.history.pushState(null, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };
  const tabTitle: Record<string, string> = {
    products: 'My products',
    services: isArtisan ? 'My skills and services' : 'My services',
    projects: isArtisan ? 'Portfolio and past work' : 'Showcase of my work',
    upload: itemKind === 'PRODUCT' ? 'Add a product' : itemKind === 'SERVICE' ? (isArtisan ? 'Add a skill or service' : 'Add a service') : 'Add past work',
    leads: 'Customer requests',
    reviews: 'Reviews and ratings',
    settings: isArtisan ? 'My artisan profile' : 'My shop profile',
    preowned: isArtisan ? 'Sell used items' : 'My used items',
    enquiries: isArtisan ? 'Customer enquiries and bookings' : 'Customer enquiries',
    insights: isArtisan ? 'Artisan insights' : 'Shop insights',
    messages: 'Messages',
    help: 'Help and support',
    rewards: 'Sponsor a reward',
  };
  const initial = (primaryProvider.name || 'E').charAt(0).toUpperCase();
  const NavBtn: React.FC<{ tab?: typeof activeTab; page?: string; icon: React.ReactNode; label: string; count?: number; soon?: boolean }> = ({ tab, page, icon, label, count, soon }) => (
    <button
      type="button"
      className={`vd-nav${tab && activeTab === tab ? ' is-on' : ''}`}
      aria-current={tab && activeTab === tab ? 'page' : undefined}
      onClick={() => (tab ? goTab(tab) : page ? goPage(page) : undefined)}
    >
      {icon}
      <span>{label}</span>
      {soon ? <span className="vd-nav-soon">Soon</span> : count ? <span className="vd-nav-count">{count > 99 ? '99+' : count}</span> : null}
    </button>
  );

  return (
    <div className="vd">
      {/* ======================================================== */}
      {/* SIDEBAR (a slide-out menu on phones)                     */}
      {/* ======================================================== */}
      <aside className={`vd-side${drawerOpen ? ' is-open' : ''}`} aria-label="Dashboard menu">
        <div className="vd-side-logo" onClick={() => goPage('Home')} role="link" tabIndex={0} onKeyDown={e => e.key === 'Enter' && goPage('Home')}>
          <EclatLogo light={true} size={34} />
        </div>
        <p className={`vd-side-role ${isArtisan ? 'is-artisan' : 'is-vendor'}`}>
          {isArtisan ? <Wrench size={14} aria-hidden="true" /> : <Store size={14} aria-hidden="true" />}
          {isArtisan ? 'Artisan dashboard' : 'Vendor dashboard'}
        </p>

        <div className="vd-side-card">
          <span className="vd-side-avatar">
            {primaryProvider.image_url ? <img src={primaryProvider.image_url} alt="" /> : initial}
          </span>
          <div>
            <span className="vd-side-name" title={primaryProvider.name}>{primaryProvider.name}</span>
            <span className={`vd-side-badge${isApproved ? '' : draft ? ' is-bad' : ' is-wait'}`}>
              {isApproved ? <BadgeCheck size={13} aria-hidden="true" /> : draft ? <AlertTriangle size={13} aria-hidden="true" /> : <Hourglass size={13} aria-hidden="true" />}
              <span className="vd-side-badge-text">{isApproved ? `Approved ${isArtisan ? 'artisan' : 'vendor'}` : statusNotice.badge}</span>
            </span>
          </div>
        </div>

        <nav aria-label="Overview">
          <NavBtn tab="dashboard" icon={<LayoutDashboard size={19} />} label="Overview" />
        </nav>

        <p className="vd-side-label">What I offer</p>
        <nav aria-label="What I offer">
          <NavBtn tab="settings" icon={<Store size={19} />} label={isArtisan ? 'My artisan profile' : 'My shop profile'} />
          {isArtisan ? (
            <>
              <NavBtn tab="services" icon={<Wrench size={19} />} label="My skills" count={serviceCount} />
              <NavBtn tab="projects" icon={<Images size={19} />} label="Past work" count={projectCount} />
              {productCount > 0 && <NavBtn tab="products" icon={<Box size={19} />} label="My products" count={productCount} />}
              <NavBtn tab="preowned" icon={<Tag size={19} />} label="Sell used items" count={mySales.length} />
            </>
          ) : (
            <>
              <NavBtn tab="products" icon={<Box size={19} />} label="My products" count={productCount} />
              <NavBtn tab="preowned" icon={<Tag size={19} />} label="My used items" count={mySales.length} />
              {serviceCount > 0 && <NavBtn tab="services" icon={<Wrench size={19} />} label="My services" count={serviceCount} />}
              {projectCount > 0 && <NavBtn tab="projects" icon={<Images size={19} />} label="Work showcase" count={projectCount} />}
            </>
          )}
        </nav>

        <p className="vd-side-label">What I need</p>
        <nav aria-label="What I need">
          <NavBtn page="Products" icon={<Search size={19} />} label="Find products" />
          <NavBtn page="Artisans" icon={<Wrench size={19} />} label="Find professionals" />
          <NavBtn page="Pre-owned" icon={<ShoppingCart size={19} />} label="Buy used items" />
          <NavBtn page="My Requests" icon={<Send size={19} />} label="My requests" count={myOpenRequestCount} />
          <NavBtn page="Responses" icon={<MessageSquareQuote size={19} />} label="My responses" count={quotesReceived} />
        </nav>

        <p className="vd-side-label">Customers</p>
        <nav aria-label="Customers">
          <NavBtn tab="leads" icon={<Megaphone size={19} />} label="Customer requests" count={matchingLeadCount} />
          {/* Messages are live: always open them (the Messages page explains if the server refuses) */}
          <NavBtn page="Messages" icon={<MessagesSquare size={19} />} label="Messages" count={chatUnread} />
          <NavBtn tab="reviews" icon={<Star size={19} />} label="Reviews & ratings" count={totalReviewsCount} />
          <NavBtn tab="insights" icon={<BarChart3 size={19} />} label="Insights" />
          <NavBtn tab="rewards" icon={<Gift size={19} />} label="Sponsor a reward" />
          <NavBtn page="Notifications" icon={<Bell size={19} />} label="Notifications" count={unreadCount} />
        </nav>

        <div className="vd-side-foot">
          <nav aria-label="More">
            {isAdmin && <NavBtn page="Admin" icon={<ShieldCheck size={19} />} label="Admin console" />}
            <NavBtn page="Home" icon={<Globe size={19} />} label="Back to marketplace" />
            <NavBtn tab="help" icon={<LifeBuoy size={19} />} label="Help & support" />
            <NavBtn page="Account" icon={<Settings size={19} />} label="Account settings" />
            <button
              type="button"
              className="vd-nav"
              onClick={() => {
                logout();
                onToast('You are signed out', 'info');
                onNavigate('Home');
              }}
            >
              <LogOut size={19} />
              <span>Log out</span>
            </button>
          </nav>
        </div>
      </aside>
      {drawerOpen && <div className="vd-scrim" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}

      <div className="vd-body">
        {/* ======================================================== */}
        {/* TOP BAR                                                  */}
        {/* ======================================================== */}
        <header className="vd-top">
          <button type="button" className="vd-top-menu" onClick={() => setDrawerOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <span className="vd-top-logo">
            <EclatLogo light={true} size={30} />
          </span>
          <label className="vd-search">
            <Search size={18} aria-hidden="true" />
            <span className="vd-sr">Search your listings</span>
            <input
              type="search"
              placeholder="Search your products, services and work…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !['products', 'services', 'projects'].includes(activeTab)) {
                  setActiveTab(isArtisan ? 'services' : 'products');
                }
              }}
            />
          </label>
          <div className="vd-top-right">
            <span className={`vd-role-pill vd-top-role ${isArtisan ? 'is-artisan' : 'is-vendor'}`}>
              {isArtisan ? <Wrench size={13} aria-hidden="true" /> : <Store size={13} aria-hidden="true" />}
              {isArtisan ? 'Artisan dashboard' : 'Vendor dashboard'}
            </span>
            <button type="button" className="vd-icon-btn" onClick={() => onNavigate('Messages')} aria-label={`Messages${chatUnread ? `, ${chatUnread} unread` : ''}`} title="Messages">
              <MessagesSquare size={20} />
              {chatUnread > 0 && <span className="vd-dot">{chatUnread > 9 ? '9+' : chatUnread}</span>}
            </button>
            <button type="button" className="vd-icon-btn" onClick={() => onNavigate('Notifications')} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}>
              <Bell size={20} />
              {unreadCount > 0 && <span className="vd-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            <span className="vd-user">
              <span className="vd-side-avatar">{(user?.name || initial).charAt(0).toUpperCase()}</span>
              <strong>{user?.name || primaryProvider.name}</strong>
            </span>
          </div>
        </header>

        <main className="vd-main">
          {activeTab !== 'dashboard' && (
            <div className="vd-page-head">
              <button type="button" className="vd-link" onClick={() => goTab('dashboard')}>
                <ChevronLeft size={16} aria-hidden="true" /> Overview
              </button>
              <h1 className="vd-page-title">{tabTitle[activeTab]}</h1>
            </div>
          )}

          {activeTab !== 'dashboard' && !isApproved && draft && (
            <section className="vd-alert" role="alert" style={{ marginBottom: 18 }}>
              <span className="vd-alert-icon" aria-hidden="true"><AlertTriangle size={22} /></span>
              <div>
                <strong>
                  {missing.length} item{missing.length === 1 ? '' : 's'} still needed for review
                  {left !== null && <> · {left} day{left === 1 ? '' : 's'} left</>}
                </strong>
                <p>
                  {activeTab === 'settings'
                    ? 'Fields marked "Needed for review" are missing. Save when you are done.'
                    : 'Your profile will not be reviewed until it is complete.'}
                </p>
              </div>
              {activeTab !== 'settings' && (
                <button type="button" className="vd-btn vd-btn-danger" onClick={() => editField(missing.find(m => m.fieldId)?.fieldId)}>
                  Finish my profile
                </button>
              )}
            </section>
          )}

          {activeTab !== 'dashboard' && !isApproved && !draft && (
            <section className="vd-notice" role="status" style={{ marginBottom: 18 }}>
              <span className="vd-notice-icon" aria-hidden="true"><Hourglass size={22} /></span>
              <div>
                <strong>{statusNotice.title}</strong>
                <p>{statusNotice.text}</p>
              </div>
            </section>
          )}

          {/* ======================================================== */}
          {/* OVERVIEW                                                 */}
          {/* ======================================================== */}
          {activeTab === 'dashboard' && isApproved && <CommunityCard kind={communityKind(primaryProvider)} />}
          {activeTab === 'dashboard' && primaryProvider && (
            <ProfileFixes provider={primaryProvider} ownerName={user?.name} onEditField={editField} />
          )}
          {activeTab === 'dashboard' && (
            <VendorOverview
              provider={primaryProvider}
              userName={user?.name || ''}
              isArtisan={isArtisan}
              isApproved={isApproved}
              statusNotice={statusNotice}
              needsUpdate={providerStatus === 'MORE_INFO' || providerStatus === 'REJECTED'}
              draft={draft}
              required={required}
              daysLeft={left}
              deadline={deadline}
              onEditField={editField}
              onResendConfirmation={resendConfirmation}
              resending={resending}
              listings={myListings}
              reviews={providerReviews}
              avgRating={avgProviderRating}
              leads={leadPool}
              isMatchingLead={isMatchingLead}
              myRequests={myRequests}
              quotesReceived={quotesReceived}
              notifications={notifications}
              unreadCount={unreadCount}
              onTab={goTab}
              mySales={mySales}
              onAdd={onAdd}
              onNavigate={onNavigate}
              onOpenPublicProfile={openPublicProfile}
              onRespondToRequest={onRespondToRequest}
            />
          )}

        {/* ======================================================== */}
        {/* PRODUCTS, SERVICES AND PAST WORK                         */}
        {/* ======================================================== */}
        {['products', 'services', 'projects'].includes(activeTab) && (() => {
          const kindOfTab: ListingKind = activeTab === 'services' ? 'SERVICE' : activeTab === 'projects' ? 'PROJECT' : 'PRODUCT';
          const word = activeTab === 'services' ? 'service' : activeTab === 'projects' ? 'past work' : 'product';
          const subTabs = [
            ...(!isArtisan || productCount > 0 ? [{ tab: 'products' as const, label: 'Products', count: productCount, icon: <Box size={16} /> }] : []),
            ...(isArtisan || serviceCount > 0 ? [{ tab: 'services' as const, label: isArtisan ? 'Skills' : 'Services', count: serviceCount, icon: <Wrench size={16} /> }] : []),
            ...(isArtisan || projectCount > 0 ? [{ tab: 'projects' as const, label: isArtisan ? 'Past work' : 'Showcase', count: projectCount, icon: <Images size={16} /> }] : []),
          ];
          return (
            <div className="vd-view">
              {subTabs.length > 1 && <div className="vd-subtabs" role="tablist" aria-label="What you list">
                {subTabs.map(t => (
                  <button
                    key={t.tab}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t.tab}
                    className={activeTab === t.tab ? 'is-on' : ''}
                    onClick={() => setActiveTab(t.tab)}
                  >
                    {t.icon} {t.label} <span>{t.count}</span>
                  </button>
                ))}
              </div>}

              <div className="vd-toolbar">
                <label className="vd-field-inline">
                  <Search size={18} aria-hidden="true" />
                  <span className="vd-sr">Search</span>
                  <input
                    type="search"
                    placeholder={`Search your ${activeTab === 'projects' ? 'past work' : activeTab}…`}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </label>
                <div className="vd-seg" role="group" aria-label="Show">
                  {(['ALL', 'ACTIVE', 'HIDDEN'] as const).map(st => (
                    <button key={st} type="button" className={filterStatus === st ? 'is-on' : ''} aria-pressed={filterStatus === st} onClick={() => setFilterStatus(st)}>
                      {st === 'ALL' ? 'All' : st === 'ACTIVE' ? 'Live' : 'Hidden'}
                    </button>
                  ))}
                </div>
                <button type="button" className="vd-btn vd-btn-lime" onClick={() => onAdd(kindOfTab)}>
                  {isApproved ? <Plus size={17} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />} Add {word}
                </button>
              </div>

              {filteredListings.length > 0 ? (
                <ul className="vd-listings">
                  {filteredListings.map(item => {
                    const thumb = item.image_url || (item.images ? String(item.images).split(',')[0].trim() : '');
                    return (
                      <li key={item.id} className={`vd-listing${item.status === 'HIDDEN' ? ' is-hidden' : ''}`}>
                        <div className="vd-listing-media">
                          {thumb ? (
                            <img src={thumb} alt="" loading="lazy" />
                          ) : (
                            <span aria-hidden="true">
                              {item.kind === 'SERVICE' ? <Wrench size={34} /> : item.kind === 'PROJECT' ? <Images size={34} /> : <Box size={34} />}
                            </span>
                          )}
                          <span className={`vd-live${item.status === 'ACTIVE' ? '' : ' is-off'}`}>
                            {item.status === 'ACTIVE' ? 'Live' : 'Hidden'}
                          </span>
                        </div>
                        <div className="vd-listing-body">
                          <p className="vd-listing-meta">
                            {[item.category_name || item.custom_category, item.location_area].filter(Boolean).join(' · ') || (item.kind === 'SERVICE' ? 'Service' : item.kind === 'PROJECT' ? 'Past work' : 'Product')}
                          </p>
                          <h3 className="vd-listing-title">{item.name}</h3>
                          {item.description && <p className="vd-listing-desc">{item.description}</p>}
                          <div className="vd-listing-row">
                            <strong className="vd-listing-price">
                              {item.kind === 'PROJECT' ? 'Portfolio' : item.price ? `₦${Number(item.price).toLocaleString('en-NG')}` : 'Price on request'}
                            </strong>
                            {item.kind !== 'PROJECT' && (
                              <AvailabilityBadge
                                status={item.availability_status || 'AVAILABLE'}
                                size="sm"
                                interactive
                                onStatusChange={newStatus => handleUpdateItemAvailability(item.id, newStatus)}
                              />
                            )}
                          </div>
                        </div>
                        <div className="vd-listing-actions">
                          <button type="button" onClick={() => handleToggleStatus(item)} title={isApproved ? undefined : 'Available once your profile is approved'}>
                            {item.status === 'ACTIVE' ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                            {item.status === 'ACTIVE' ? 'Hide' : 'Show'}
                          </button>
                          <button type="button" onClick={() => handleOpenEdit(item)}>
                            <Pencil size={16} aria-hidden="true" /> Edit
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            onClick={() => {
                              if (!isApproved) {
                                onToast('Your profile needs to be approved before you can delete items.', 'error');
                                return;
                              }
                              setItemToDelete(item);
                            }}
                          >
                            <Trash2 size={16} aria-hidden="true" /> Delete
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="vd-empty-card">
                  <span className="vd-empty-icon" aria-hidden="true">
                    {activeTab === 'services' ? <Wrench size={30} /> : activeTab === 'projects' ? <Images size={30} /> : <Box size={30} />}
                  </span>
                  <h2>{searchQuery || filterStatus !== 'ALL' ? `No ${word} matches` : `No ${activeTab === 'projects' ? 'past work' : activeTab} yet`}</h2>
                  <p>
                    {searchQuery || filterStatus !== 'ALL'
                      ? 'Try another word, or show all.'
                      : activeTab === 'projects'
                      ? 'Photos of jobs you have done help customers trust you and choose you.'
                      : `Add your first ${word} so customers around LAUTECH and Ogbomoso can find it.`}
                  </p>
                  {searchQuery || filterStatus !== 'ALL' ? (
                    <button type="button" className="vd-btn vd-btn-outline" onClick={() => { setSearchQuery(''); setFilterStatus('ALL'); }}>
                      Show all
                    </button>
                  ) : (
                    <button type="button" className="vd-btn vd-btn-lime" onClick={() => onAdd(kindOfTab)}>
                      {isApproved ? <Plus size={17} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />} Add your first {word}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* ======================================================== */}
        {/* ADD A PRODUCT, SERVICE OR PAST WORK                      */}
        {/* ======================================================== */}
        {activeTab === 'upload' && (
          !isApproved ? (
            <div className="vd-empty-card">
              <span className="vd-empty-icon is-wait" aria-hidden="true"><Hourglass size={30} /></span>
              <h2>{statusNotice.title}</h2>
              <p>{statusNotice.text}</p>
              <button type="button" className="vd-btn vd-btn-outline" onClick={() => goTab('dashboard')}>Back to overview</button>
            </div>
          ) : (
            <div className="vd-form-wrap">
              <form className="vd-card vd-form" onSubmit={handleUploadSubmit}>
                {isArtisan && <div className="vd-field">
                  <span className="vd-label">What are you adding?</span>
                  <div className="vd-kinds is-two" role="radiogroup" aria-label="What are you adding">
                    {([
                      { k: 'SERVICE', icon: <Wrench size={22} />, t: 'A skill or service', d: 'What you do: repairs, tailoring, hair, wiring, tutoring' },
                      { k: 'PROJECT', icon: <Images size={22} />, t: 'Past work', d: 'Photos of jobs you have finished' },
                    ] as const).map(o => (
                      <button
                        key={o.k}
                        type="button"
                        role="radio"
                        aria-checked={itemKind === o.k}
                        className={`vd-kind${itemKind === o.k ? ' is-on' : ''}`}
                        onClick={() => setItemKind(o.k)}
                      >
                        <span className="vd-kind-icon" aria-hidden="true">{o.icon}</span>
                        <strong>{o.t}</strong>
                        <span>{o.d}</span>
                      </button>
                    ))}
                  </div>
                </div>}

                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-item-name">
                    {itemKind === 'PRODUCT' ? 'Product name' : itemKind === 'SERVICE' ? (isArtisan ? 'Your skill or service' : 'Service name') : 'Title of the job'}
                  </label>
                  <input
                    id="vd-item-name"
                    className="vd-input"
                    required
                    placeholder={
                      itemKind === 'PRODUCT'
                        ? 'e.g. Casio fx-991EX scientific calculator'
                        : itemKind === 'SERVICE'
                        ? 'e.g. Hostel wiring and fan installation'
                        : 'e.g. Solar inverter setup at a hostel in Adenike'
                    }
                    value={itemName}
                    onChange={e => setItemName(e.target.value)}
                  />
                </div>

                <div className="vd-grid-2">
                  <CategorySelect
                    categories={categories}
                    listingType={itemKind === 'PRODUCT' ? 'PRODUCT' : 'SERVICE'}
                    value={itemCategoryId}
                    customCategory={itemCustomCategory}
                    onChange={id => setItemCategoryId(id)}
                    onCustomCategoryChange={setItemCustomCategory}
                    required={false}
                    label="Category"
                    placeholder="Choose a category"
                  />
                  <div className="form-group">
                    <label htmlFor="vd-item-area">Area</label>
                    <select id="vd-item-area" value={itemLocationId} onChange={e => setItemLocationId(e.target.value)}>
                      <option value="">Choose your area</option>
                      {locations.map(loc => (
                        <option key={loc.id} value={loc.id}>{loc.area}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {itemKind !== 'PROJECT' && (
                  <div className="vd-field">
                    <label className="vd-label" htmlFor="vd-item-price">Price</label>
                    <div className="vd-price">
                      <div className={`vd-input-icon${priceOnRequest ? ' is-off' : ''}`}>
                        <span aria-hidden="true">₦</span>
                        <input
                          id="vd-item-price"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="15000"
                          disabled={priceOnRequest}
                          value={priceOnRequest ? '' : itemPrice}
                          onChange={e => setItemPrice(e.target.value)}
                        />
                      </div>
                      <label className="vd-switch">
                        <input type="checkbox" checked={priceOnRequest} onChange={e => setPriceOnRequest(e.target.checked)} />
                        <span className="vd-switch-track" aria-hidden="true" />
                        Price on request
                      </label>
                    </div>
                  </div>
                )}

                <div className="vd-field">
                  <MultiImageUpload
                    label={itemKind === 'PRODUCT' ? 'Photos of the product (up to 5)' : itemKind === 'PROJECT' ? 'Photos of the finished job (up to 5)' : 'Photos of your work (up to 5)'}
                    hint={
                      itemKind === 'PRODUCT'
                        ? 'The first photo is the cover. Show it from different angles in good light.'
                        : itemKind === 'PROJECT'
                        ? 'Before and after photos work really well.'
                        : 'Show examples of your work or happy customers.'
                    }
                    maxImages={5}
                    value={itemImages}
                    onChange={imgs => {
                      setItemImages(imgs);
                      const first = imgs.split(',')[0];
                      if (first) setItemImageUrl(first);
                    }}
                  />
                </div>

                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-item-desc">Description</label>
                  <textarea
                    id="vd-item-desc"
                    className="vd-input vd-textarea"
                    rows={4}
                    placeholder="Key features, condition, how long it takes, what is included, delivery…"
                    value={itemDescription}
                    onChange={e => setItemDescription(e.target.value)}
                  />
                  <ContactNotice text={`${itemName} ${itemDescription}`} />
                </div>

                <div className="vd-form-foot">
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => goTab(itemKind === 'SERVICE' ? 'services' : itemKind === 'PROJECT' ? 'projects' : 'products')}>
                    Cancel
                  </button>
                  <button type="submit" className="vd-btn vd-btn-lime" disabled={isUploading}>
                    {isUploading ? 'Publishing…' : <>Publish {itemKind === 'PRODUCT' ? 'product' : itemKind === 'SERVICE' ? 'service' : 'past work'} <ArrowRight size={17} aria-hidden="true" /></>}
                  </button>
                </div>
              </form>

              <aside className="vd-card vd-hints">
                <h2><Lightbulb size={18} aria-hidden="true" /> What gets more customers</h2>
                <ul>
                  <li><Check size={15} aria-hidden="true" /> A clear name people would search for</li>
                  <li><Check size={15} aria-hidden="true" /> Real photos, the first one sharp and bright</li>
                  <li><Check size={15} aria-hidden="true" /> A price, or "price on request" if it varies</li>
                  <li><Check size={15} aria-hidden="true" /> Your area, so nearby customers find you</li>
                  <li><Check size={15} aria-hidden="true" /> A few honest lines in the description</li>
                </ul>
              </aside>
            </div>
          )
        )}

        {/* ======================================================== */}
        {/* CUSTOMER REQUESTS                                        */}
        {/* ======================================================== */}
        {activeTab === 'leads' && (
          <div className="vd-view">
            <div className="vd-toolbar">
              <div className="vd-seg" role="group" aria-label="Which requests">
                <button type="button" className={!onlyMatchingLeads ? 'is-on' : ''} aria-pressed={!onlyMatchingLeads} onClick={() => setOnlyMatchingLeads(false)}>
                  All <span>{leadPool.length}</span>
                </button>
                <button type="button" className={onlyMatchingLeads ? 'is-on' : ''} aria-pressed={onlyMatchingLeads} onClick={() => setOnlyMatchingLeads(true)}>
                  In my category <span>{matchingLeadCount}</span>
                </button>
              </div>
              <p className="vd-toolbar-note">Requests in your category come first. Send a quote to win the job.</p>
              <button type="button" className="vd-btn vd-btn-outline" onClick={onRefresh}>
                <RefreshCw size={16} aria-hidden="true" /> Refresh
              </button>
            </div>

            {openRequests.length > 0 ? (
              <ul className="vd-leads">
                {openRequests.map(lead => (
                  <li key={lead.id} className={`vd-lead${isMatchingLead(lead) ? ' is-match' : ''}`}>
                    <div className="vd-lead-top">
                      <span className="vd-tag is-open">{lead.custom_category || lead.category || lead.category_name || 'Request'}</span>
                      {isMatchingLead(lead) && <span className="vd-tag is-match"><Sparkles size={12} aria-hidden="true" /> Your category</span>}
                    </div>
                    <h3>{lead.title}</h3>
                    {lead.description && <p className="vd-lead-desc">{lead.description}</p>}
                    <p className="vd-lead-meta">
                      <span><MapPin size={14} aria-hidden="true" /> {placeOf(lead).line}</span>
                      <span><UserRound size={14} aria-hidden="true" /> {lead.customer_name || 'A customer'}</span>
                    </p>
                    <div className="vd-lead-foot">
                      <div>
                        <span className="vd-lead-label">Budget</span>
                        <strong>{lead.budget ? `₦${Number(lead.budget).toLocaleString('en-NG')}` : 'Open to offers'}</strong>
                      </div>
                      {quoteByRequest.has(lead.id) ? (
                        <button type="button" className="vd-btn vd-btn-outline" onClick={() => openQuoteChat(quoteByRequest.get(lead.id)!)}>
                          <MessagesSquare size={16} aria-hidden="true" /> Quote sent, open chat
                        </button>
                      ) : (
                        <button type="button" className="vd-btn vd-btn-lime" onClick={() => onRespondToRequest(lead)}>
                          Send a quote <ArrowRight size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="vd-empty-card">
                <span className="vd-empty-icon" aria-hidden="true"><Megaphone size={30} /></span>
                <h2>{onlyMatchingLeads ? 'No requests in your category right now' : 'No open requests right now'}</h2>
                <p>New requests from students and residents will appear here. Check back soon.</p>
                {onlyMatchingLeads && (
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setOnlyMatchingLeads(false)}>See all requests</button>
                )}
              </div>
            )}

            {sentQuotes.length > 0 && (
              <section className="vd-sent" aria-labelledby="vd-sent-title">
                <h2 id="vd-sent-title" className="vd-sent-title">
                  Quotes you sent <span>{sentQuotes.length}</span>
                </h2>
                <ul className="vd-leads">
                  {sentQuotes.map(q => (
                    <li key={q.id} className="vd-lead">
                      <div className="vd-lead-top">
                        <span className={`vd-tag${q.replied ? ' is-match' : ' is-open'}`}>{q.replied ? 'Customer replied' : 'Waiting for a reply'}</span>
                      </div>
                      <h3>{q.title}</h3>
                      {q.message && <p className="vd-lead-desc">{q.message}</p>}
                      <p className="vd-lead-meta">
                        {q.customer && <span><UserRound size={14} aria-hidden="true" /> {q.customer}</span>}
                        {q.when && <span>Sent {new Date(q.when).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</span>}
                      </p>
                      <div className="vd-lead-foot">
                        <div>
                          <span className="vd-lead-label">Your price</span>
                          <strong>{q.price != null ? `₦${Number(q.price).toLocaleString('en-NG')}` : 'Not given'}</strong>
                        </div>
                        <button type="button" className={`vd-btn ${q.replied ? 'vd-btn-lime' : 'vd-btn-outline'}`} onClick={() => openQuoteChat(q)}>
                          <MessagesSquare size={16} aria-hidden="true" /> Open chat
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* REVIEWS AND RATINGS                                      */}
        {/* ======================================================== */}
        {activeTab === 'reviews' && (() => {
          const dist = [5, 4, 3, 2, 1].map(n => ({ n, c: providerReviews.filter(r => r.rating === n).length }));
          const shownReviews = providerReviews.filter(r => reviewFilterRating === 'ALL' || r.rating === reviewFilterRating);
          return (
            <div className="vd-view">
              <section className="vd-card vd-rating">
                <div className="vd-rating-big">
                  <strong>{totalReviewsCount > 0 ? avgProviderRating : '–'}</strong>
                  <span className="vd-stars" aria-label={`${avgProviderRating} out of 5`}>
                    {[1, 2, 3, 4, 5].map(i => (
                      <Star key={i} size={18} className={totalReviewsCount > 0 && i <= Math.round(Number(avgProviderRating)) ? 'is-on' : ''} aria-hidden="true" />
                    ))}
                  </span>
                  <span className="vd-rating-count">
                    {totalReviewsCount > 0 ? `${totalReviewsCount} review${totalReviewsCount === 1 ? '' : 's'}` : 'No reviews yet'}
                  </span>
                </div>
                <div className="vd-dist">
                  {dist.map(d => (
                    <div key={d.n} className="vd-dist-row">
                      <span>{d.n}<Star size={12} aria-hidden="true" /></span>
                      <span className="vd-dist-bar"><i style={{ width: `${totalReviewsCount ? (d.c / totalReviewsCount) * 100 : 0}%` }} /></span>
                      <span>{d.c}</span>
                    </div>
                  ))}
                </div>
                <button type="button" className="vd-btn vd-btn-outline" onClick={loadProviderReviews} disabled={loadingReviews}>
                  <RefreshCw size={16} aria-hidden="true" /> {loadingReviews ? 'Refreshing…' : 'Refresh'}
                </button>
              </section>

              <div className="vd-seg vd-seg-wrap" role="group" aria-label="Filter by stars">
                {(['ALL', 5, 4, 3, 2, 1] as const).map(f => (
                  <button key={String(f)} type="button" className={reviewFilterRating === f ? 'is-on' : ''} aria-pressed={reviewFilterRating === f} onClick={() => setReviewFilterRating(f)}>
                    {f === 'ALL' ? 'All' : <>{f} <Star size={12} aria-hidden="true" /></>}
                    <span>{f === 'ALL' ? providerReviews.length : dist.find(d => d.n === f)?.c}</span>
                  </button>
                ))}
              </div>

              {shownReviews.length > 0 ? (
                <ul className="vd-reviews">
                  {shownReviews.map(rev => (
                    <li key={rev.id} className="vd-review">
                      <div className="vd-review-head">
                        <span className="vd-side-avatar" aria-hidden="true">{(rev.customer_name || 'C').charAt(0).toUpperCase()}</span>
                        <div>
                          <strong>{rev.customer_name || 'A customer'}</strong>
                          <span>{new Date(rev.created_at).toLocaleDateString('en-NG', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                        </div>
                        <span className="vd-stars" aria-label={`${rev.rating} out of 5`}>
                          {[1, 2, 3, 4, 5].map(i => (
                            <Star key={i} size={16} className={i <= rev.rating ? 'is-on' : ''} aria-hidden="true" />
                          ))}
                        </span>
                      </div>
                      {rev.comment && <p>“{rev.comment}”</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="vd-empty-card">
                  <span className="vd-empty-icon" aria-hidden="true"><Star size={30} /></span>
                  <h2>{providerReviews.length === 0 ? 'No reviews yet' : 'No reviews with that rating'}</h2>
                  <p>
                    {providerReviews.length === 0
                      ? 'After you serve a customer, ask them to leave a review. It helps the next customer choose you.'
                      : 'Try another filter.'}
                  </p>
                </div>
              )}
            </div>
          );
        })()}

        {/* ======================================================== */}
        {/* PROFILE SETTINGS                                         */}
        {/* ======================================================== */}
        {activeTab === 'settings' && (
          <>
          <ProfileHeader
            provider={primaryProvider}
            user={user}
            isArtisan={isArtisan}
            name={profileName}
            photo={profileImageUrl}
            meta={[categories.find(c => c.id === profileCategoryId)?.name || profileCustomCategory, locations.find(l => l.id === profileLocationId)?.area].filter(Boolean).join(' · ')}
            statusLabel={isApproved ? `Approved ${isArtisan ? 'artisan' : 'shop'}` : statusNotice.badge}
            isApproved={isApproved}
            done={completion.filter(r => r.done).length}
            total={completion.length}
          />
          <div className="vd-form-wrap">
            <form className="vd-card vd-form vd-form-pro" onSubmit={handleSaveProfile}>
              <section className="vd-psec">
                <header className="vd-psec-head">
                  <span className="vd-psec-icon" aria-hidden="true"><Store size={20} /></span>
                  <div>
                    <h2 className="vd-psec-title">{isArtisan ? 'Your work' : 'Your shop'}</h2>
                    <p>{isArtisan ? 'Your work name, main skill and what you do' : 'Shop name, what you sell and a short description'}</p>
                  </div>
                  <span className="vd-psec-n">1</span>
                </header>
                <div className="vd-field">
                <label className="vd-label" htmlFor="vd-p-name">{isArtisan ? 'Work name' : 'Shop name'} {needMark('name')} <span className="vd-label-note">Customers see this</span></label>
                <input id="vd-p-name" className="vd-input" required value={profileName} onChange={e => setProfileName(e.target.value)} />
                <p className="vd-hint">
                  {isArtisan
                    ? 'Your own name is fine, or a trade name like "Ade Electricals". '
                    : 'Your shop or brand name, e.g. "Grace Kitchen", not your personal name. '}
                  You can change it any time. Your own name ({user?.name || 'the account owner'}) stays private.
                </p>
              </div>
              <div id="vd-p-category" className="vd-anchor">
              {needMark('category') && <p className="vd-need-line">{needMark('category')}</p>}
              <CategorySelect
                categories={categories}
                listingType={isArtisan ? 'ARTISAN' : 'BUSINESS'}
                value={profileCategoryId}
                customCategory={profileCustomCategory}
                onChange={id => setProfileCategoryId(id)}
                onCustomCategoryChange={setProfileCustomCategory}
                required={false}
                label="Main category"
                placeholder="Choose a category"
              />
              </div>
              <div className="vd-field">
                <label className="vd-label" htmlFor="vd-p-desc">
                  Description {needMark('description')} <span className={`vd-label-note${descOk ? ' is-ok' : ''}`}>{descOk ? 'Good, thank you' : `${descWords} of ${DESC_MIN_WORDS}+ words`}</span>
                </label>
                <textarea
                  id="vd-p-desc"
                  className="vd-input vd-textarea"
                  rows={4}
                  placeholder={isArtisan ? 'What you do, how long you have done it, where you work…' : 'What you sell, opening hours, delivery, what makes you different…'}
                  value={profileDescription}
                  onChange={e => setProfileDescription(e.target.value)}
                />
                <ContactNotice text={`${profileName} ${profileDescription}`} />
                <p className="vd-hint">
                  Our team reads this before approving you. In 2 or 3 sentences, tell customers{' '}
                  {isArtisan ? 'the jobs you do, how long you have done them, and when you are available' : 'what you sell, your price range, and your opening days and hours'}
                  . No phone numbers or links: customers chat with you in the app.
                </p>
              </div>
              </section>

              <section className="vd-psec">
                <header className="vd-psec-head">
                  <span className="vd-psec-icon" aria-hidden="true"><ImagePlus size={20} /></span>
                  <div>
                    <h2 className="vd-psec-title">{isArtisan ? 'Logo or photo of your work' : 'Logo or shop photo'} {needMark('photo')}</h2>
                    <p>The first thing customers see. A real photo builds trust.</p>
                  </div>
                  <span className="vd-psec-n">2</span>
                </header>
                <div className="vd-field vd-anchor" id="vd-p-photo">
                {photoLost && !profileImageUrl && (
                  <div className="vd-photo-lost" role="alert">
                    <strong>Your phone closed the app while you were choosing the photo</strong>
                    <p>So the photo did not arrive. This happens when the phone is low on memory. Please try this:</p>
                    <ol>
                      <li>Close your other apps and Chrome tabs.</li>
                      <li>Tap <b>Tap to add a photo</b> below and pick the logo from your Gallery or Files. Do not take a new picture with the camera.</li>
                    </ol>
                    <p>Still not working? Send your logo to us on WhatsApp and we will add it for you.</p>
                    <a className="vd-btn vd-btn-ghost" href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Hello, please add my logo to my ECLAT CONNECT shop: ${primaryProvider?.name || ''}. I will send the picture here.`)}`} target="_blank" rel="noopener noreferrer">
                      Send my logo on WhatsApp
                    </a>
                  </div>
                )}
                <ImageUpload
                  label={isArtisan ? 'A clear photo of you or your workshop' : 'Your shop front, sign or logo'}
                  value={profileImageUrl}
                  onChange={url => savePhotoNow(url)}
                  hint={isArtisan ? 'Your face or a job you did' : 'Your logo or shop front'}
                />
                <p className="vd-hint">A real photo helps customers recognise and trust you.</p>
              </div>
              </section>

              <section className="vd-psec">
                <header className="vd-psec-head">
                  <span className="vd-psec-icon" aria-hidden="true"><Phone size={20} /></span>
                  <div>
                    <h2 className="vd-psec-title">How customers reach you</h2>
                    <p>Keep your number in these boxes. Only take it out of your description.</p>
                  </div>
                  <span className="vd-psec-n">3</span>
                </header>
                <div className="vd-grid-2">
                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-p-phone">Phone number {needMark('phone')}</label>
                  <div className="vd-input-icon">
                    <Phone size={17} aria-hidden="true" />
                    <input id="vd-p-phone" type="tel" inputMode="tel" required value={profilePhone} onChange={e => setProfilePhone(e.target.value)} />
                  </div>
                  <p className="vd-hint">Needed. Customers call you through the Call button, and the number stays on your account.</p>
                </div>
                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-p-wa">WhatsApp number <span className="vd-label-note">for chat alerts</span> {needMark('whatsapp')}</label>
                  <div className="vd-input-icon">
                    <MessageCircle size={17} aria-hidden="true" />
                    <input id="vd-p-wa" type="tel" inputMode="tel" placeholder="0803 111 2233" value={profileWhatsapp} onChange={e => setProfileWhatsapp(e.target.value)} />
                  </div>
                </div>
              </div>
              </section>

              <section className="vd-psec">
                <header className="vd-psec-head">
                  <span className="vd-psec-icon" aria-hidden="true"><MapPin size={20} /></span>
                  <div>
                    <h2 className="vd-psec-title">Where you are</h2>
                    <p>So nearby customers find you first.</p>
                  </div>
                  <span className="vd-psec-n">4</span>
                </header>
                <div className="vd-grid-2">
                <div className="form-group">
                  <label htmlFor="vd-p-area">Area {needMark('location')}</label>
                  <select id="vd-p-area" value={profileLocationId} onChange={e => setProfileLocationId(e.target.value)}>
                    <option value="">Choose your area</option>
                    {locations.map(loc => (
                      <option key={loc.id} value={loc.id}>{loc.area}</option>
                    ))}
                  </select>
                </div>
                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-p-landmark">Nearby landmark {needMark('landmark')}</label>
                  <input id="vd-p-landmark" className="vd-input" placeholder="e.g. Opposite LAUTECH second gate" value={profileLandmark} onChange={e => setProfileLandmark(e.target.value)} />
                </div>
              </div>
              <div className="vd-field">
                <label className="vd-label" htmlFor="vd-p-loc">Address or directions</label>
                <input id="vd-p-loc" className="vd-input" value={profileLocation} onChange={e => setProfileLocation(e.target.value)} />
              </div>
              {onlineAllowed && (
                <label className="vd-online" htmlFor="vd-p-online">
                  <input
                    type="checkbox"
                    id="vd-p-online"
                    checked={profileOnline}
                    onChange={e => chooseOnline(e.target.checked)}
                  />
                  <span className="vd-online-text">
                    <strong>I also take jobs online</strong>
                    Clients anywhere can find you under Remote work. Agree the job in the chat, send the work in the chat, then confirm the deal.
                    {profileOnline && <em> Your description now ends with a "Works online" line.</em>}
                  </span>
                </label>
              )}
              </section>

              <section className="vd-psec">
                <header className="vd-psec-head">
                  <span className="vd-psec-icon" aria-hidden="true"><ShieldCheck size={20} /></span>
                  <div>
                    <h2 className="vd-psec-title">Business registration</h2>
                    <p>Needed for a 100% profile and the Verified badge. You can still sell while you get it.</p>
                  </div>
                  <span className="vd-psec-n">5</span>
                </header>
                {!profileCac.trim() && (
                  <p className="vd-need-line">
                    <span className="vd-need">Needed for 100% and the Verified badge</span>
                  </p>
                )}
                <div className="vd-field">
                  <span className="vd-label" id="vd-p-regtype-label">Registered with</span>
                  <div className="vd-seg vd-seg-wrap" role="radiogroup" aria-labelledby="vd-p-regtype-label">
                    {(['CAC', 'SMEDAN'] as RegType[]).map(t => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={profileRegType === t}
                        className={profileRegType === t ? 'is-on' : ''}
                        onClick={() => setProfileRegType(t)}
                      >
                        {t === 'CAC' ? 'CAC (Corporate Affairs Commission)' : 'SMEDAN (small business)'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="vd-field">
                <label className="vd-label" htmlFor="vd-p-cac">
                  {profileRegType === 'CAC' ? 'CAC registration number' : 'SMEDAN registration number'}
                </label>
                <input
                  id="vd-p-cac"
                  className="vd-input"
                  placeholder={profileRegType === 'CAC' ? (isArtisan ? 'e.g. BN1234567' : 'e.g. RC1234567 or BN1234567') : 'As printed on your SMEDAN certificate (not your phone number)'}
                  value={profileCac}
                  onChange={e => setProfileCac(e.target.value.toUpperCase())}
                  maxLength={profileRegType === 'CAC' ? 12 : 24}
                  autoComplete="off"
                />
                {registrationProblem(profileRegType, profileCac) && (
                  <p className="vd-hint" role="alert" style={{ color: '#b42318', fontWeight: 700 }}>
                    {registrationProblem(profileRegType, profileCac)}
                  </p>
                )}
                <p className="vd-hint">
                  {primaryProvider?.cac_verified
                    ? 'Checked by our team. Your page shows the Verified badge once our team gives it.'
                    : profileRegType === 'CAC'
                      ? 'Your RC or BN number from the Corporate Affairs Commission. No CAC yet? Choose SMEDAN if you are registered as a small business.'
                      : 'The number on your SMEDAN certificate. Our team checks it before giving the Verified badge.'}
                </p>
              </div>
              <div className="vd-field">
                <ImageUpload
                  label={`Photo of your ${profileRegType} certificate`}
                  value={profileCacDoc}
                  onChange={url => setProfileCacDoc(url)}
                  hint="The certificate with your registration number"
                  doneNote="Only our team sees this photo."
                />
                <p className="vd-hint">A clear photo of the certificate helps our team check your number faster. Only our team sees it; customers never do.</p>
              </div>
              </section>

              <div className="vd-form-foot vd-form-sticky">
                <button type="button" className="vd-btn vd-btn-outline" onClick={() => goTab('dashboard')}>Cancel</button>
                <button type="submit" className="vd-btn vd-btn-lime" disabled={isSavingProfile}>
                  {isSavingProfile ? 'Saving…' : <>Save changes <ArrowRight size={17} aria-hidden="true" /></>}
                </button>
              </div>
            </form>

            <aside className="vd-card vd-preview">
              <p className="vd-preview-label">How customers see you</p>
              <div className="vd-preview-card">
                <span className="vd-preview-photo">
                  {profileImageUrl ? <img src={profileImageUrl} alt="" /> : <span>{(profileName || 'E').charAt(0).toUpperCase()}</span>}
                </span>
                <strong>{profileName || 'Your name'}</strong>
                <span className="vd-preview-meta">
                  {[categories.find(c => c.id === profileCategoryId)?.name || profileCustomCategory, locations.find(l => l.id === profileLocationId)?.area].filter(Boolean).join(' · ') || 'Category · Area'}
                </span>
                <p>{profileDescription.trim() || 'Your description shows here.'}</p>
                <span className="vd-preview-btns">
                  <span><Phone size={14} aria-hidden="true" /> Call</span>
                  <span className="is-wa"><MessageCircle size={14} aria-hidden="true" /> Chat now</span>
                </span>
              </div>
            </aside>
          </div>
          </>
        )}

        {/* ======================================================== */}
        {/* MY PRE-OWNED LISTINGS                                    */}
        {/* ======================================================== */}
        {activeTab === 'preowned' && (
          <div className="vd-view">
            <div className="vd-toolbar">
              <p className="vd-toolbar-note">
                Things you no longer use, for sale to people nearby. Mark them reserved or sold as buyers come.
              </p>
              <button type="button" className="vd-btn vd-btn-lime" onClick={() => goPage('Sell Pre-owned Item')}>
                <Plus size={17} aria-hidden="true" /> Add used item
              </button>
            </div>

            {mySales.length > 0 ? (
              <ul className="vd-listings">
                {mySales.map(r => {
                  const thumb = r.image_url || (r.images ? String(r.images).split(',')[0].trim() : '');
                  return (
                    <li key={r.id} className="vd-listing">
                      <div className="vd-listing-media">
                        {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span aria-hidden="true"><Tag size={34} /></span>}
                        {r.condition && <span className="vd-live is-off">{r.condition}</span>}
                      </div>
                      <div className="vd-listing-body">
                        <p className="vd-listing-meta">
                          {[r.custom_category || r.category_name || r.category, placeOf(r).line].filter(Boolean).join(' · ') || 'Used item'}
                        </p>
                        <h3 className="vd-listing-title">{r.title}</h3>
                        {r.description && <p className="vd-listing-desc">{r.description}</p>}
                        <div className="vd-listing-row">
                          <strong className="vd-listing-price">
                            {r.budget ? `₦${Number(r.budget).toLocaleString('en-NG')}` : 'Price on request'}
                          </strong>
                          <AvailabilityBadge
                            status={r.availability_status || 'AVAILABLE'}
                            size="sm"
                            interactive
                            onStatusChange={next => handleSaleAvailability(r.id, next)}
                          />
                        </div>
                        <p className="vd-hint">Listed {new Date(r.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                      </div>
                      <div className="vd-listing-actions is-one">
                        <button type="button" className="is-danger" onClick={() => setSaleToRemove(r)}>
                          <Trash2 size={16} aria-hidden="true" /> Remove listing
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="vd-empty-card">
                <span className="vd-empty-icon" aria-hidden="true"><Tag size={30} /></span>
                <h2>No used items listed yet</h2>
                <p>A phone you upgraded, furniture, a fridge, textbooks: sell them to students and residents nearby.</p>
                <button type="button" className="vd-btn vd-btn-lime" onClick={() => goPage('Sell Pre-owned Item')}>
                  <Plus size={17} aria-hidden="true" /> Add your first used item
                </button>
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* COMING SOON: needs new backend work                      */}
        {/* ======================================================== */}
        {activeTab === 'enquiries' && (() => {
          const soon = {
            enquiries: {
              icon: <Inbox size={30} />,
              title: isArtisan ? 'Enquiries and bookings are coming soon' : 'Customer enquiries are coming soon',
              text: isArtisan
                ? 'You will get an inbox of customer enquiries and booking requests here, and accept, decline or ask for more details in one tap.'
                : 'You will get an inbox of customer enquiries about your business and products here, and mark each one Contacted or Resolved.',
            },
          }[activeTab as 'enquiries'];
          return (
            <div className="vd-empty-card vd-soon">
              <span className="vd-empty-icon" aria-hidden="true">{soon.icon}</span>
              <span className="vd-nav-soon">Coming soon</span>
              <h2>{soon.title}</h2>
              <p>{soon.text}</p>
              <p className="vd-hint">Until then, customers chat with you in the app from your public page, and requests for you appear under Customer requests.</p>
              <div className="vd-form-foot" style={{ justifyContent: 'center', borderTop: 0 }}>
                <button type="button" className="vd-btn vd-btn-outline" onClick={() => goTab('leads')}>See customer requests</button>
                <button type="button" className="vd-btn vd-btn-royal" onClick={openPublicProfile} disabled={!isApproved}>View my public page</button>
              </div>
            </div>
          );
        })()}

        {/* ======================================================== */}
        {/* HELP AND SUPPORT                                         */}
        {/* ======================================================== */}
        {activeTab === 'insights' && (
          <VendorInsights
            providerId={primaryProvider.id}
            isArtisan={isArtisan}
            isApproved={isApproved}
            onOpenPublicPage={openPublicProfile}
            onAddItem={() => onAdd(isArtisan ? 'SERVICE' : 'PRODUCT')}
          />
        )}

        {activeTab === 'rewards' && <VendorRewards shopName={primaryProvider.name} isApproved={isApproved} onToast={onToast} />}

        {activeTab === 'help' && (
          <div className="vd-view">
            <div className="vd-help">
              {[
                {
                  q: isArtisan ? 'How do I set up my artisan profile?' : 'How do I set up my shop profile?',
                  a: `Open ${isArtisan ? 'My artisan profile' : 'My shop profile'}, fill in your name, category, a short description, your phone and WhatsApp numbers (WhatsApp is for alerts when customers message you), your area and a photo, then save. The ECLAT CONNECT team reviews new profiles before they go live.`,
                },
                isArtisan
                  ? { q: 'How do I list a service?', a: 'Go to My services and tap Add service. Give it a clear name, a category, your area, a price or "price on request", photos and a short description.' }
                  : { q: 'How do I list a product?', a: 'Go to My products and tap Add product. Give it a clear name, a category, your area, a price or "price on request", photos and a short description.' },
                ...(isArtisan ? [{ q: 'How do I add to my portfolio?', a: 'Go to Portfolio / work gallery and tap Add past work. Add a title, photos of the finished job and a few words about it.' }] : []),
                { q: 'How do I sell a used item?', a: `Open ${isArtisan ? 'Sell used items' : 'My used items'} and tap Add used item. Add photos, the condition and your asking price. Mark it Reserved or Sold when a buyer comes.` },
                { q: 'How do I post something I need?', a: 'Tap Post what I need. Say what you need, pick a category and your area, add a budget if you like, and post. Quotes you receive appear under My responses.' },
                { q: 'How do I respond to customer requests?', a: `Open Customer requests. Requests in your category show first. Tap Send a quote, write your offer and price, and send. Only approved ${isArtisan ? 'artisans' : 'vendors'} can send quotes.` },
                { q: 'Why can I not add items yet?', a: 'New profiles are reviewed first. Once yours is approved, adding and editing items unlocks. Check Notifications for any message from the team.' },
              ].map(item => (
                <details key={item.q} className="vd-faq">
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
            <div className="vd-card vd-contact">
              <span className="vd-empty-icon" aria-hidden="true"><LifeBuoy size={28} /></span>
              <div>
                <h2>Still need help?</h2>
                <p>Message or email the ECLAT CONNECT team and we will get back to you.</p>
              </div>
              <div className="vd-contact-actions">
                <a className="vd-btn vd-btn-lime vd-btn-link" href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('Hello ECLAT CONNECT support, I need help with my shop.')}`} target="_blank" rel="noopener noreferrer">WhatsApp support</a>
                <a className="vd-btn vd-btn-outline vd-btn-link" href={`mailto:${SUPPORT_EMAIL}`}>Email support</a>
              </div>
            </div>
          </div>
        )}

        {/* Confirm removing a used item */}
        {saleToRemove && (
          <div className="vd-modal-backdrop" onClick={() => !removingSale && setSaleToRemove(null)}>
            <div className="vd-modal vd-modal-sm" role="alertdialog" aria-modal="true" aria-labelledby="vd-rm-title" onClick={e => e.stopPropagation()}>
              <span className="vd-empty-icon is-danger" aria-hidden="true"><Trash2 size={26} /></span>
              <h2 id="vd-rm-title">Remove “{saleToRemove.title}”?</h2>
              <p>Buyers will no longer see it. If it has sold, you can mark it Sold instead.</p>
              <div className="vd-form-foot">
                <button type="button" className="vd-btn vd-btn-outline" onClick={() => setSaleToRemove(null)} disabled={removingSale}>Keep it</button>
                <button type="button" className="vd-btn vd-btn-danger" onClick={handleRemoveSale} disabled={removingSale}>
                  {removingSale ? 'Removing…' : 'Yes, remove'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit a listing */}
        {editingListing && (
          <div className="vd-modal-backdrop" onClick={() => setEditingListing(null)}>
            <div className="vd-modal" role="dialog" aria-modal="true" aria-labelledby="vd-edit-title" onClick={e => e.stopPropagation()}>
              <div className="vd-modal-head">
                <h2 id="vd-edit-title">Edit {editingListing.kind === 'PRODUCT' ? 'product' : editingListing.kind === 'SERVICE' ? 'service' : 'past work'}</h2>
                <button type="button" className="vd-icon-btn" onClick={() => setEditingListing(null)} aria-label="Close">
                  <X size={18} />
                </button>
              </div>

              <form className="vd-form" onSubmit={handleSaveEdit}>
                <div className="vd-field">
                  <span className="vd-label">Type</span>
                  <div className="vd-seg" role="radiogroup" aria-label="Type">
                    {(['PRODUCT', 'SERVICE', 'PROJECT'] as const).filter(k => k === editingListing.kind || (isArtisan ? k !== 'PRODUCT' : k === 'PRODUCT')).map(k => (
                      <button key={k} type="button" role="radio" aria-checked={editKind === k} className={editKind === k ? 'is-on' : ''} onClick={() => setEditKind(k)}>
                        {k === 'PRODUCT' ? 'Product' : k === 'SERVICE' ? 'Service' : 'Past work'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-e-name">Name</label>
                  <input id="vd-e-name" className="vd-input" required value={editName} onChange={e => setEditName(e.target.value)} />
                </div>

                <div className="vd-grid-2">
                  <CategorySelect
                    categories={categories}
                    listingType={editKind === 'PRODUCT' ? 'PRODUCT' : 'SERVICE'}
                    value={editCategoryId}
                    customCategory={editCustomCategory}
                    onChange={id => setEditCategoryId(id)}
                    onCustomCategoryChange={setEditCustomCategory}
                    required={false}
                    label="Category"
                    placeholder="Choose a category"
                  />
                  <div className="form-group">
                    <label htmlFor="vd-e-area">Area</label>
                    <select id="vd-e-area" value={editLocationId} onChange={e => setEditLocationId(e.target.value)}>
                      <option value="">Choose your area</option>
                      {locations.map(loc => (
                        <option key={loc.id} value={loc.id}>{loc.area}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-e-price">Price</label>
                  <div className="vd-price">
                    <div className={`vd-input-icon${editPriceOnRequest ? ' is-off' : ''}`}>
                      <span aria-hidden="true">₦</span>
                      <input
                        id="vd-e-price"
                        type="number"
                        min="0"
                        step="0.01"
                        disabled={editPriceOnRequest}
                        value={editPriceOnRequest ? '' : editPrice}
                        onChange={e => setEditPrice(e.target.value)}
                      />
                    </div>
                    <label className="vd-switch">
                      <input type="checkbox" checked={editPriceOnRequest} onChange={e => setEditPriceOnRequest(e.target.checked)} />
                      <span className="vd-switch-track" aria-hidden="true" />
                      Price on request
                    </label>
                  </div>
                </div>

                <div className="vd-grid-2">
                  <div className="vd-field">
                    <span className="vd-label">Visible to customers?</span>
                    <div className="vd-seg" role="radiogroup" aria-label="Visibility">
                      <button type="button" role="radio" aria-checked={editStatus === 'ACTIVE'} className={editStatus === 'ACTIVE' ? 'is-on' : ''} onClick={() => setEditStatus('ACTIVE')}>
                        <Eye size={14} aria-hidden="true" /> Live
                      </button>
                      <button type="button" role="radio" aria-checked={editStatus === 'HIDDEN'} className={editStatus === 'HIDDEN' ? 'is-on' : ''} onClick={() => setEditStatus('HIDDEN')}>
                        <EyeOff size={14} aria-hidden="true" /> Hidden
                      </button>
                    </div>
                  </div>
                  <div className="vd-field">
                    <span className="vd-label">Availability</span>
                    <div className="vd-seg" role="radiogroup" aria-label="Availability">
                      {(['AVAILABLE', 'RESERVED', 'SOLD'] as AvailabilityStatus[]).map(a => (
                        <button key={a} type="button" role="radio" aria-checked={editAvailabilityStatus === a} className={editAvailabilityStatus === a ? 'is-on' : ''} onClick={() => setEditAvailabilityStatus(a)}>
                          {a === 'AVAILABLE' ? 'Available' : a === 'RESERVED' ? 'Reserved' : 'Sold'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="vd-field">
                  <MultiImageUpload
                    label="Photos (up to 5)"
                    maxImages={5}
                    value={editImages}
                    onChange={imgs => {
                      setEditImages(imgs);
                      const first = imgs.split(',')[0];
                      if (first) setEditImageUrl(first);
                    }}
                  />
                </div>

                <div className="vd-field">
                  <label className="vd-label" htmlFor="vd-e-desc">Description</label>
                  <textarea id="vd-e-desc" className="vd-input vd-textarea" rows={3} value={editDescription} onChange={e => setEditDescription(e.target.value)} />
                  <ContactNotice text={`${editName} ${editDescription}`} />
                </div>

                <div className="vd-form-foot">
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setEditingListing(null)}>Cancel</button>
                  <button type="submit" className="vd-btn vd-btn-lime" disabled={isUpdating}>
                    {isUpdating ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Confirm delete */}
        {itemToDelete && (
          <div className="vd-modal-backdrop" onClick={() => !isDeleting && setItemToDelete(null)}>
            <div className="vd-modal vd-modal-sm" role="alertdialog" aria-modal="true" aria-labelledby="vd-del-title" onClick={e => e.stopPropagation()}>
              <span className="vd-empty-icon is-danger" aria-hidden="true"><Trash2 size={26} /></span>
              <h2 id="vd-del-title">Delete “{itemToDelete.name}”?</h2>
              <p>It will be removed from your listings and customers will no longer see it. This can’t be undone.</p>
              <div className="vd-form-foot">
                <button type="button" className="vd-btn vd-btn-outline" onClick={() => setItemToDelete(null)} disabled={isDeleting}>Keep it</button>
                <button type="button" className="vd-btn vd-btn-danger" onClick={handleConfirmDelete} disabled={isDeleting}>
                  {isDeleting ? 'Deleting…' : 'Yes, delete'}
                </button>
              </div>
            </div>
          </div>
        )}
        </main>
      </div>

      {/* Phone tab bar */}
      <nav className="vd-tabbar" aria-label="Dashboard">
        <button type="button" className={activeTab === 'dashboard' ? 'is-on' : ''} onClick={() => goTab('dashboard')}>
          <LayoutDashboard size={21} /> Overview
        </button>
        <button
          type="button"
          className={['products', 'services', 'projects'].includes(activeTab) ? 'is-on' : ''}
          onClick={() => goTab(isArtisan ? 'services' : 'products')}
        >
          {isArtisan ? <Wrench size={21} /> : <Box size={21} />} {isArtisan ? 'Skills' : 'Listings'}
        </button>
        <button type="button" className="vd-tab-plus" onClick={() => onAdd(isArtisan ? 'SERVICE' : 'PRODUCT')} aria-label={isArtisan ? 'Add a skill' : 'Add a product'}>
          <span className="vd-plus"><Plus size={26} strokeWidth={2.6} /></span>
        </button>
        <button type="button" className={activeTab === 'leads' ? 'is-on' : ''} onClick={() => goTab('leads')}>
          <Megaphone size={21} /> Requests
        </button>
        <button type="button" className={activeTab === 'settings' ? 'is-on' : ''} onClick={() => goTab('settings')}>
          <UserRound size={21} /> Profile
        </button>
      </nav>
    </div>
  );
};

/** A quote this shop sent, from GET /me/sent-responses (field names read loosely) */
interface SentQuote {
  id: string;
  requestId: string | null;
  title: string;
  price: number | null;
  message: string;
  when: string | null;
  conversationId: string | null;
  replied: boolean;
  customer: string;
  customerId: string | null;
}

function toSentQuote(r: any): SentQuote {
  const req = r?.request || {};
  const price = r?.price ?? r?.amount ?? r?.quote_amount;
  return {
    id: String(r?.id ?? r?.response_id ?? ''),
    requestId: r?.request_id ?? req.id ?? null,
    title: r?.request_title || req.title || 'A customer request',
    price: price != null && price !== '' && !Number.isNaN(Number(price)) ? Number(price) : null,
    message: String(r?.message || r?.note || ''),
    when: r?.created_at || r?.sent_at || null,
    conversationId: r?.conversation_id || null,
    replied: Boolean(r?.customer_replied ?? r?.has_customer_reply ?? r?.replied ?? r?.customer_has_replied),
    customer: r?.customer_name || req.customer_name || '',
    customerId: r?.customer_id || req.customer_id || req.user_id || null,
  };
}
