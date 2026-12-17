import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { destinations } from './navigation';
import { NavigationList } from './Sidebar';

const shortcuts = ['/dashboard', '/crop', '/live', '/weather'].map(path => destinations.find(item => item[0] === path)!);

export function MobileNav() {
  const drawer = useRef<HTMLDialogElement>(null);
  const close = () => drawer.current?.close();
  return (
    <div className="md:hidden">
      <nav aria-label="Shortcuts" className="fixed z-40 bottom-0 inset-x-0 grid grid-cols-5 border-t border-agri-200 bg-white pb-[env(safe-area-inset-bottom)] text-[11px] font-medium">
        {shortcuts.map(([path,,Icon], i) => (
          <NavLink key={path} to={path} className={({isActive}) => 'flex flex-col gap-1 items-center py-3 ' + (isActive ? 'text-agri-700 bg-agri-100' : 'text-[#516355]')}>
            <Icon size={20}/>{['Home','Crops','Camera','Weather'][i]}
          </NavLink>
        ))}
        <button className="flex flex-col gap-1 items-center py-3" onClick={() => drawer.current?.showModal()}><Menu size={20}/>Menu</button>
      </nav>
      <dialog ref={drawer} aria-label="Farm navigation" className="m-0 h-dvh max-h-none w-80 bg-[#102e20] text-white backdrop:bg-black/40" onClick={event => {
        if (event.clientX > event.currentTarget.getBoundingClientRect().right) close();
      }}>
        <div className="flex items-center justify-between pl-6 pr-3 py-3"><strong>AgriNexus</strong><button aria-label="Close menu" className="p-3" onClick={close}><X size={20}/></button></div>
        <NavigationList onSelect={close}/>
      </dialog>
    </div>
  );
}
