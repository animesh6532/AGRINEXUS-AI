import { LayoutDashboard, Sprout, ScanLine, Bug, FlaskConical, Droplets, Mountain, TrendingUp, Camera, CloudSun, BarChart3, Calendar, History, User, Settings, type LucideIcon } from 'lucide-react';

type Destination = [path: string, name: string, icon: LucideIcon];

export const sections: { title: string; items: Destination[] }[] = [
  { title: 'Overview', items: [
    ['/dashboard', 'Dashboard', LayoutDashboard],
    ['/weather', 'Weather', CloudSun],
    ['/market', 'Market prices', BarChart3],
    ['/crop-calendar', 'Crop calendar', Calendar],
  ] },
  { title: 'Field tools', items: [
    ['/crop', 'Crop selection', Sprout],
    ['/disease', 'Plant health', ScanLine],
    ['/live', 'Live camera', Camera],
    ['/pest', 'Pest risk', Bug],
    ['/fertilizer', 'Fertilizer', FlaskConical],
    ['/irrigation', 'Irrigation', Droplets],
    ['/soil', 'Soil analysis', Mountain],
    ['/yield', 'Yield forecast', TrendingUp],
  ] },
  { title: 'Account', items: [
    ['/history', 'History', History],
    ['/profile', 'My profile', User],
    ['/settings', 'Settings', Settings],
  ] },
];

export const destinations = sections.flatMap(section => section.items);
