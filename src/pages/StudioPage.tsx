import React, { useMemo, useState } from 'react';
import {
  Compass,
  Eye,
  Flame,
  FolderOpen,
  Grid,
  MapPin,
  Search,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { useKnight } from '../context/KnightContext';
import { PageTopbar } from '../components/PageTopbar';
import { formatDistance, haversineMeters } from '../utils/crypto';

type StudioTab = 'categories' | 'trending' | 'yours' | 'socials' | 'near';

export const StudioPage: React.FC = () => {
  const {
    data,
    users,
    currentUser,
    studioInitialQuery,
    canViewProject,
    toggleStar,
    navigate,
    updatePresence,
    showToast,
  } = useKnight();

  const [tab, setTab] = useState<StudioTab>('categories');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState(studioInitialQuery || '');
  const [sortBy, setSortBy] = useState<'stars' | 'newest'>('stars');
  const [myCoords, setMyCoords] = useState<{ lat: number; lng: number } | null>(null);

  const visibleProjects = useMemo(
    () => Object.values(data.projects).filter((p) => canViewProject(p)),
    [canViewProject, data.projects]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = visibleProjects.filter((p) => {
      if (tab === 'yours' && p.ownerId !== currentUser?.id) return false;
      if (tab === 'socials' && !currentUser?.friends.includes(p.ownerId)) return false;
      if (tab === 'near' && !p.location) return false;
      if (tab === 'categories' && category !== 'All' && p.category !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.category} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = list.slice().sort((a, b) => {
      if (tab === 'near' && myCoords && a.location && b.location) {
        return (
          haversineMeters(myCoords.lat, myCoords.lng, a.location.lat, a.location.lng) -
          haversineMeters(myCoords.lat, myCoords.lng, b.location.lat, b.location.lng)
        );
      }
      if (sortBy === 'stars' || tab === 'trending') {
        return (b.stars || 0) - (a.stars || 0);
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    return list;
  }, [category, currentUser?.friends, currentUser?.id, myCoords, query, sortBy, tab, visibleProjects]);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation unsupported', true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setMyCoords(c);
        updatePresence(c.lat, c.lng, pos.coords.accuracy);
        setTab('near');
        showToast('Sorted by nearest builds');
      },
      () => showToast('Location permission denied', true)
    );
  };

  return (
    <div className="knight-page">
      <PageTopbar
        title="Knight Studio"
        right={
          <button type="button" className="repo-btn" onClick={detectLocation}>
            <MapPin size={14} /> Near Me
          </button>
        }
      />

      <div className="studio-tabs">
        {(
          [
            ['categories', 'Categories', <Grid key="g" size={22} />],
            ['trending', 'Trending', <Flame key="f" size={22} />],
            ['yours', 'Yours', <UserCheck key="u" size={22} />],
            ['socials', 'Socials', <Users key="s" size={22} />],
            ['near', 'Near You', <Compass key="c" size={22} />],
          ] as [StudioTab, string, React.ReactNode][]
        ).map(([id, label, icon]) => (
          <div
            key={id}
            className={`studio-tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            {icon}
            <span style={{ fontSize: '.82rem', fontWeight: 500 }}>{label}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}
          />
          <input
            className="k-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, tags, categories..."
            style={{ paddingLeft: 40 }}
          />
        </div>
        <select
          className="k-input"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'stars' | 'newest')}
          style={{ width: 150 }}
        >
          <option value="stars">Most Starred</option>
          <option value="newest">Recently Updated</option>
        </select>
      </div>

      {tab === 'categories' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
          {['All', 'Web', 'Game', 'Backend', 'Hardware', 'AI'].map((cat) => (
            <button
              key={cat}
              type="button"
              className={`studio-category-pill ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div style={{ padding: 48, textAlign: 'center', border: '1px solid var(--panel-border)', borderRadius: 18, color: 'var(--text-tertiary)' }}>
          No matching projects found in this Studio view.
        </div>
      ) : (
        <div className="dash-grid">
          {filtered.map((p) => {
            const owner = users[p.ownerId];
            const starred = !!currentUser && (p.starredBy || []).includes(currentUser.id);
            const dist =
              myCoords && p.location
                ? formatDistance(haversineMeters(myCoords.lat, myCoords.lng, p.location.lat, p.location.lng))
                : null;

            return (
              <div key={p.id} className="dash-card theme-blue" style={{ cursor: 'default' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="repo-vis is-public">{p.category}</span>
                  <button
                    type="button"
                    className={`star-toggle ${starred ? 'starred' : ''}`}
                    onClick={() => toggleStar(p.id)}
                  >
                    <Star size={13} fill={starred ? 'currentColor' : 'none'} />
                    {p.stars || 0}
                  </button>
                </div>

                <h3>{p.name}</h3>
                <p>{p.description}</p>
                <div style={{ fontSize: '.75rem', color: 'var(--text-tertiary)' }}>
                  by {owner?.username || 'Knight'} · {Object.keys(p.files).length} files
                  {dist ? ` · ${dist}` : ''}
                </div>

                <div style={{ display: 'flex', gap: 8, paddingTop: 10, borderTop: '1px solid var(--panel-border)' }}>
                  <button
                    type="button"
                    className="repo-btn"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => navigate('projectDetailPage', { projectId: p.id })}
                  >
                    <FolderOpen size={14} /> Open
                  </button>
                  <button
                    type="button"
                    className="repo-btn"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => navigate('previewPage', { projectId: p.id })}
                  >
                    <Eye size={14} /> Preview
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
