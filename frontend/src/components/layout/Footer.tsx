import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="mt-10 flex flex-wrap gap-5 border-t border-agri-200 px-6 py-7 pr-24 text-sm text-[#526456]">
      <Link className="font-semibold" to="/">AgriNexus AI</Link>
      <Link to="/profile">Profile</Link>
      <Link to="/settings">Settings</Link>
    </footer>
  );
}
