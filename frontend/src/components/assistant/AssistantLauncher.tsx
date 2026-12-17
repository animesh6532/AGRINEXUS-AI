import { MessageCircle } from 'lucide-react';
import { useFarmAICopilot } from '../../context/FarmAICopilotContext';
import { useLocation } from 'react-router-dom';

export function AssistantLauncher() {
  const { isOpen, toggleAssistant } = useFarmAICopilot();
  const { pathname } = useLocation();
  const publicPage = ['/', '/login', '/signup', '/forgot-password'].includes(pathname);
  if (isOpen) return null;
  return (
    <button onClick={toggleAssistant} aria-label="Ask AgriNexus" title="Ask AgriNexus"
      className={'fixed z-40 right-4 md:right-6 md:bottom-6 grid size-12 place-items-center rounded-full border border-white/40 bg-[#16482f] text-white shadow-lg hover:bg-agri-600 ' +
        (publicPage ? 'bottom-5' : 'bottom-[calc(5rem+env(safe-area-inset-bottom))]')}>
      <MessageCircle size={22}/>
    </button>
  );
}
