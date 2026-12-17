import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LogOut, PanelLeft, Sprout } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { sections } from './navigation';

export function NavigationList({ collapsed = false, onSelect }: {collapsed?: boolean; onSelect?: () => void}) {
  const { logout } = useAuth();
  return (
    <nav aria-label="Workspace" className="px-3 pb-6">
      {sections.map(({title, items}) => (
        <section key={title} className="mt-5">
          {!collapsed && <h2 className="px-3 pb-2 text-[11px] uppercase tracking-[.14em] font-semibold text-[#a5bdac]">{title}</h2>}
          {items.map(([path, name, Icon]) => (
            <NavLink key={path} to={path} title={name} aria-label={name} onClick={onSelect}
              className={({isActive}) => 'flex items-center gap-3 rounded-lg min-h-10 px-3 my-0.5 text-sm font-medium ' +
                (collapsed ? 'justify-center ' : '') + (isActive ? 'bg-[#d4e768] text-[#112a19]' : 'text-[#e2ece4] hover:bg-white/10')}>
              <Icon size={18} strokeWidth={1.7}/>{!collapsed && name}
            </NavLink>
          ))}
        </section>
      ))}
      <button onClick={logout} title="Sign out" aria-label="Sign out" className={'mt-4 flex w-full items-center gap-3 border-t border-white/15 px-3 pt-5 text-sm text-white/80 hover:text-white ' + (collapsed ? 'justify-center' : '')}>
        <LogOut size={18}/>{!collapsed && 'Sign out'}
      </button>
    </nav>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  useEffect(() => {
    function toggle(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        onToggle();
      }
    }
    window.addEventListener('keydown', toggle);
    return () => window.removeEventListener('keydown', toggle);
  }, [onToggle]);
  return (
    <aside className={'hidden md:block sticky top-0 h-dvh overflow-y-auto shrink-0 bg-[#102e20] text-white ' + (collapsed ? 'w-[72px]' : 'w-[220px] xl:w-60')}>
      <div className="sticky top-0 bg-[#102e20] flex items-center justify-between px-4 h-16 border-b border-white/10">
        {!collapsed && <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-lg"><Sprout className="text-[#d4e768]"/>AgriNexus</Link>}
        <button className="p-2 rounded-lg hover:bg-white/10" onClick={onToggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}><PanelLeft size={18}/></button>
      </div>
      <NavigationList collapsed={collapsed}/>
    </aside>
  );
}
