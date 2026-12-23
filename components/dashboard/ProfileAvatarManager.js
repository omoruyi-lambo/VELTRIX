'use client';
/* eslint-disable @next/next/no-img-element -- local blob previews cannot use next/image. */

import { useRef, useState } from 'react';
import Avatar from '@/components/dashboard/Avatar';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function readImage(file) {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('This image could not be opened.'));
    image.src = URL.createObjectURL(file);
  });
}

export default function ProfileAvatarManager({ user, profile, onDraftChange }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [crop, setCrop] = useState({ zoom: 1, x: 0, y: 0 });
  const [error, setError] = useState('');

  const chooseFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Choose a JPEG, PNG or WebP image.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('The image must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }
    try {
      const image = await readImage(file);
      setPreview({ file, url: image.src, image });
      setCrop({ zoom: 1, x: 0, y: 0 });
      onDraftChange({ file, remove: false, crop: { zoom: 1, x: 0, y: 0 } });
    } catch (err) {
      setError(err.message);
    }
  };

  const updateCrop = (key) => (event) => {
    const next = { ...crop, [key]: Number(event.target.value) };
    setCrop(next);
    if (preview) onDraftChange({ file: preview.file, remove: false, crop: next });
  };

  const remove = () => {
    setPreview(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
    onDraftChange({ file: null, remove: true, crop: null });
  };

  const cancel = () => {
    setPreview(null);
    setCrop({ zoom: 1, x: 0, y: 0 });
    setError('');
    if (inputRef.current) inputRef.current.value = '';
    onDraftChange(null);
  };

  const imageStyle = preview ? {
    transform: `translate(${crop.x}%, ${crop.y}%) scale(${crop.zoom})`,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  } : undefined;

  return (
    <div className="bg-white rounded-2xl border border-[#e4e9f0] p-6 sm:p-8 space-y-5">
      <div>
        <h2 className="text-base font-semibold text-[#071D36]">Profile picture</h2>
        <p className="text-xs text-[#52657A] mt-1">Use a clear image of yourself. JPEG, PNG or WebP, up to 5 MB.</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
        <div className="w-28 h-28 rounded-full bg-[#071D36] overflow-hidden flex items-center justify-center flex-shrink-0">
          {preview ? <img src={preview.url} alt="New profile picture preview" style={imageStyle} /> : <Avatar profile={profile} user={user} size="lg" />}
        </div>
        <div className="flex-1 space-y-3 text-center sm:text-left">
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseFile} className="sr-only" />
          <div className="flex flex-wrap justify-center sm:justify-start gap-2">
            <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl bg-[#071D36] hover:bg-[#102B48] text-white text-sm font-semibold px-4 py-2.5 transition-colors">
              <i className="fa-solid fa-camera" /> {preview ? 'Choose another' : 'Change profile picture'}
            </button>
            {(profile?.avatar_url || preview) && <button type="button" onClick={remove} className="inline-flex items-center gap-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-semibold px-4 py-2.5 transition-colors">Remove</button>}
            {preview && <button type="button" onClick={cancel} className="inline-flex items-center gap-2 rounded-xl border border-[#dce3ec] text-[#52657A] hover:bg-[#F5F7FA] text-sm font-semibold px-4 py-2.5 transition-colors">Cancel</button>}
          </div>
          {preview && (
            <div className="space-y-2 max-w-sm">
              <p className="text-xs font-medium text-[#52657A]">Crop and reposition</p>
              <label className="flex items-center gap-3 text-xs text-[#52657A]">Zoom <input aria-label="Zoom" type="range" min="1" max="2" step="0.01" value={crop.zoom} onChange={updateCrop('zoom')} className="accent-[#3B82A0] flex-1" /></label>
              <label className="flex items-center gap-3 text-xs text-[#52657A]">Horizontal <input aria-label="Horizontal position" type="range" min="-25" max="25" value={crop.x} onChange={updateCrop('x')} className="accent-[#3B82A0] flex-1" /></label>
              <label className="flex items-center gap-3 text-xs text-[#52657A]">Vertical <input aria-label="Vertical position" type="range" min="-25" max="25" value={crop.y} onChange={updateCrop('y')} className="accent-[#3B82A0] flex-1" /></label>
            </div>
          )}
          <p className="text-xs text-[#a0aab4]">Your picture is shown as a circle throughout the dashboard.</p>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export async function createAvatarBlob(file, crop) {
  const image = await readImage(file);
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const zoom = crop?.zoom || 1;
  const sourceSide = side / zoom;
  const maxX = (image.naturalWidth - sourceSide) / 2;
  const maxY = (image.naturalHeight - sourceSide) / 2;
  const sx = Math.max(0, Math.min(image.naturalWidth - sourceSide, maxX + (maxX * ((crop?.x || 0) / 25))));
  const sy = Math.max(0, Math.min(image.naturalHeight - sourceSide, maxY + (maxY * ((crop?.y || 0) / 25))));
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  canvas.getContext('2d').drawImage(image, sx, sy, sourceSide, sourceSide, 0, 0, 512, 512);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not process this image.')), 'image/webp', 0.88));
}
