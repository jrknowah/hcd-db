// src/hooks/useTabFromLink.js
// Opens a section on a given tab from a link such as /Section5/<clientID>?tab=6
// (used by the dashboard's "My due items" worklist, src/utils/dueItemLinks.js).
// Returns the tab index from ?tab=, or null when the link names none.
import { useSearchParams } from 'react-router-dom';

export const useTabFromLink = () => {
  const [searchParams] = useSearchParams();
  const raw = searchParams.get('tab');
  if (raw === null || !/^\d+$/.test(raw)) return null;
  return Number(raw);
};

export default useTabFromLink;
