import { Component, Input } from '@angular/core';

// Add a name to this union + a matching @case below to introduce a new icon.
export type IconName =
  | 'edit'
  | 'trash'
  | 'users'
  | 'user'
  | 'key'
  | 'download'
  | 'upload'
  | 'chevron'
  | 'menu'
  | 'x'
  | 'cog'
  | 'building'
  | 'logout'
  | 'book'
  | 'folder'
  | 'tag'
  | 'calendar'
  | 'play'
  | 'stop'
  | 'home'
  | 'bell'
  | 'chart'
  | 'dashboard'
  | 'history'
  | 'wrench'
  | 'card'
  | 'help'
  | 'search'
  | 'map'
  | 'expand';

// Small inline-SVG icon set (Heroicons-mini style paths) — no icon library dependency,
// consistent with the template's conservative-stack philosophy (GUIDE §4). Usage:
//   <app-icon name="edit" class="h-3.5 w-3.5" />
@Component({
  selector: 'app-icon',
  standalone: true,
  template: `
    @switch (name) {
      <!-- wrench + card: stroke style, lifted from maintenance-mockup-v2.html (logo / card tap) -->
      @case ('wrench') {
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg>
      }
      @case ('card') {
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="14" height="12" rx="2"/><path d="M6.5 10h4M6.5 14h6"/><path d="M19 9.5a4 4 0 0 1 0 5M21 7.5a7 7 0 0 1 0 9"/></svg>
      }
      @case ('help') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM8.94 6.94a.75.75 0 11-1.061-1.061 3 3 0 112.871 5.026v.345a.75.75 0 01-1.5 0v-.5c0-.72.57-1.172 1.081-1.287A1.5 1.5 0 108.94 6.94zM10 15a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd"/></svg>
      }
      @case ('edit') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.586 3.586a2 2 0 112.828 2.828l-8.5 8.5a2 2 0 01-.878.507l-3 .857a.5.5 0 01-.618-.618l.857-3a2 2 0 01.507-.878l8.5-8.5z"/></svg>
      }
      @case ('trash') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8.75 1A2.75 2.75 0 006 3.75v.25H3.5a.75.75 0 000 1.5h.6l.667 10.007A2.75 2.75 0 007.51 18h4.98a2.75 2.75 0 002.743-2.493L15.9 5.5h.6a.75.75 0 000-1.5H14v-.25A2.75 2.75 0 0011.25 1h-2.5zM10 4.5h2.5v-.25c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.25H10zM8.05 7.558a.75.75 0 011.5.058l.35 7a.75.75 0 11-1.498.075l-.35-7a.75.75 0 01-.002-.133zm4.4.058a.75.75 0 10-1.498-.075l-.35 7a.75.75 0 101.498.075l.35-7z" clip-rule="evenodd"/></svg>
      }
      @case ('users') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M10 9a3 3 0 100-6 3 3 0 000 6zM6 8a2 2 0 11-4 0 2 2 0 014 0zM1.49 15.326a.78.78 0 01-.358-.442 3 3 0 014.308-3.517 6.484 6.484 0 00-1.905 3.96c-.023.222-.014.442.025.654a4.97 4.97 0 01-2.07-.655zM16.44 15.98a4.97 4.97 0 002.07-.654.78.78 0 00.357-.442 3 3 0 00-4.308-3.517 6.484 6.484 0 011.907 3.96 2.32 2.32 0 01-.026.654zM18 8a2 2 0 11-4 0 2 2 0 014 0zM5.304 16.19a.844.844 0 01-.277-.71 5 5 0 019.947 0 .843.843 0 01-.277.71A6.975 6.975 0 0110 18a6.974 6.974 0 01-4.696-1.81z"/></svg>
      }
      @case ('key') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8 7a5 5 0 113.61 4.804l-1.903 1.903a1 1 0 01-.707.293H8v1a1 1 0 01-1 1H6v1a1 1 0 01-1 1H3a1 1 0 01-1-1v-2a1 1 0 01.293-.707L8.196 8.39A5.002 5.002 0 018 7zm5-3a.75.75 0 000 1.5A1.5 1.5 0 0114.5 7 .75.75 0 0016 7a3 3 0 00-3-3z" clip-rule="evenodd"/></svg>
      }
      @case ('download') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 3a.75.75 0 01.75.75v6.638l1.96-2.158a.75.75 0 111.08 1.04l-3.25 3.5a.75.75 0 01-1.08 0l-3.25-3.5a.75.75 0 111.08-1.04l1.96 2.158V3.75A.75.75 0 0110 3zM3.5 12.75a.75.75 0 01.75.75v2.5a.75.75 0 00.75.75h10a.75.75 0 00.75-.75v-2.5a.75.75 0 011.5 0v2.5A2.25 2.25 0 0115 18.5H5a2.25 2.25 0 01-2.25-2.25v-2.5a.75.75 0 01.75-.75z" clip-rule="evenodd"/></svg>
      }
      @case ('upload') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9.25 13.25a.75.75 0 001.5 0V4.612l1.97 2.158a.75.75 0 101.06-1.06l-3.25-3.5a.75.75 0 00-1.06 0l-3.25 3.5a.75.75 0 101.06 1.06l1.97-2.158v8.638zM3.5 12.75a.75.75 0 01.75.75v2.5a.75.75 0 00.75.75h10a.75.75 0 00.75-.75v-2.5a.75.75 0 011.5 0v2.5A2.25 2.25 0 0115 18.5H5a2.25 2.25 0 01-2.25-2.25v-2.5a.75.75 0 01.75-.75z" clip-rule="evenodd"/></svg>
      }
      @case ('map') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M2 4.25A2.25 2.25 0 014.25 2h11.5A2.25 2.25 0 0118 4.25v11.5A2.25 2.25 0 0115.75 18H4.25A2.25 2.25 0 012 15.75V4.25zM4.25 3.5a.75.75 0 00-.75.75V9h5V3.5H4.25zM10 3.5V7h6.5V4.25a.75.75 0 00-.75-.75H10zm6.5 5H10v8h5.75a.75.75 0 00.75-.75V8.5zm-8 8v-6h-5v5.25c0 .414.336.75.75.75H8.5z" clip-rule="evenodd"/></svg>
      }
      @case ('expand') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M13.28 7.78l3.22-3.22v2.69a.75.75 0 001.5 0v-4.5a.75.75 0 00-.75-.75h-4.5a.75.75 0 000 1.5h2.69l-3.22 3.22a.75.75 0 001.06 1.06zM2 17.25v-4.5a.75.75 0 011.5 0v2.69l3.22-3.22a.75.75 0 011.06 1.06L4.56 16.5h2.69a.75.75 0 010 1.5h-4.5a.747.747 0 01-.75-.75zM12.22 13.28l3.22 3.22h-2.69a.75.75 0 000 1.5h4.5a.747.747 0 00.75-.75v-4.5a.75.75 0 00-1.5 0v2.69l-3.22-3.22a.75.75 0 10-1.06 1.06zM3.5 4.56l3.22 3.22a.75.75 0 001.06-1.06L4.56 3.5h2.69a.75.75 0 000-1.5h-4.5a.75.75 0 00-.75.75v4.5a.75.75 0 001.5 0V4.56z"/></svg>
      }
      @case ('search') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clip-rule="evenodd"/></svg>
      }
      @case ('chevron') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clip-rule="evenodd"/></svg>
      }
      @case ('menu') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zM2 10a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 10zm0 5.25a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75z" clip-rule="evenodd"/></svg>
      }
      @case ('x') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"/></svg>
      }
      @case ('user') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 8a3 3 0 100-6 3 3 0 000 6zM3.465 14.493a1.23 1.23 0 00.41 1.412A9.957 9.957 0 0010 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 00-13.074.003z" clip-rule="evenodd"/></svg>
      }
      @case ('cog') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8.34 1.804A1 1 0 019.32 1h1.36a1 1 0 01.98.804l.295 1.473c.497.144.971.342 1.416.587l1.253-.834a1 1 0 011.262.125l.962.962a1 1 0 01.125 1.262l-.834 1.253c.245.445.443.919.587 1.416l1.473.294a1 1 0 01.804.98v1.361a1 1 0 01-.804.98l-1.473.295a6.95 6.95 0 01-.587 1.416l.834 1.253a1 1 0 01-.125 1.262l-.962.962a1 1 0 01-1.262.125l-1.253-.834a6.953 6.953 0 01-1.416.587l-.294 1.473a1 1 0 01-.98.804H9.32a1 1 0 01-.98-.804l-.295-1.473a6.957 6.957 0 01-1.416-.587l-1.253.834a1 1 0 01-1.262-.125l-.962-.962a1 1 0 01-.125-1.262l.834-1.253a6.957 6.957 0 01-.587-1.416l-1.473-.294A1 1 0 011 10.68V9.32a1 1 0 01.804-.98l1.473-.295c.144-.497.342-.971.587-1.416l-.834-1.253a1 1 0 01.125-1.262l.962-.962A1 1 0 015.38 3.03l1.253.834a6.957 6.957 0 011.416-.587l.294-1.473zM13 10a3 3 0 11-6 0 3 3 0 016 0z" clip-rule="evenodd"/></svg>
      }
      @case ('building') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4 16.5v-13h-.25a.75.75 0 010-1.5h12.5a.75.75 0 010 1.5H16v13h.25a.75.75 0 010 1.5h-3.5a.75.75 0 01-.75-.75v-2.5a1 1 0 00-1-1h-1.5a1 1 0 00-1 1v2.5a.75.75 0 01-.75.75h-3.5a.75.75 0 010-1.5H4zM7 5.5a.75.75 0 000 1.5h1.5a.75.75 0 000-1.5H7zM6.25 9.25A.75.75 0 017 8.5h1.5a.75.75 0 010 1.5H7a.75.75 0 01-.75-.75zM7 11.5a.75.75 0 000 1.5h1.5a.75.75 0 000-1.5H7zm3.75-6.75a.75.75 0 01.75-.75h1.5a.75.75 0 010 1.5h-1.5a.75.75 0 01-.75-.75zM12 8.5a.75.75 0 000 1.5h1.5a.75.75 0 000-1.5H12zm-.75 3.75a.75.75 0 01.75-.75h1.5a.75.75 0 010 1.5H12a.75.75 0 01-.75-.75z" clip-rule="evenodd"/></svg>
      }
      @case ('logout') {
        <svg viewBox="0 0 20 20" fill="currentColor">
          <path fill-rule="evenodd" d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z" clip-rule="evenodd"/>
          <path fill-rule="evenodd" d="M6 10a.75.75 0 01.75-.75h9.546l-1.048-.943a.75.75 0 111.004-1.114l2.5 2.25a.75.75 0 010 1.114l-2.5 2.25a.75.75 0 11-1.004-1.114l1.048-.943H6.75A.75.75 0 016 10z" clip-rule="evenodd"/>
        </svg>
      }
      @case ('book') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h7.586A2 2 0 0015 17.414L15.414 17A2 2 0 0016 15.586V4a2 2 0 00-2-2H6zm1 6a1 1 0 011-1h4a1 1 0 110 2H8a1 1 0 01-1-1zm1 3a1 1 0 100 2h4a1 1 0 100-2H8z" clip-rule="evenodd"/></svg>
      }
      @case ('folder') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M3.75 3A1.75 1.75 0 002 4.75v3.26a3.235 3.235 0 011.75-.51h12.5c.644 0 1.245.188 1.75.51V6.75A1.75 1.75 0 0016.25 5h-4.836a.25.25 0 01-.177-.073L9.823 3.513A1.75 1.75 0 008.586 3H3.75zM3.75 9A1.75 1.75 0 002 10.75v4.5c0 .966.784 1.75 1.75 1.75h12.5A1.75 1.75 0 0018 15.25v-4.5A1.75 1.75 0 0016.25 9H3.75z"/></svg>
      }
      @case ('tag') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.5 3A2.5 2.5 0 003 5.5v2.879a2.5 2.5 0 00.732 1.767l6.5 6.5a2.5 2.5 0 003.536 0l2.878-2.878a2.5 2.5 0 000-3.536l-6.5-6.5A2.5 2.5 0 008.379 3H5.5zM6 7a1 1 0 100-2 1 1 0 000 2z" clip-rule="evenodd"/></svg>
      }
      @case ('calendar') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M5.75 2a.75.75 0 01.75.75V4h7V2.75a.75.75 0 011.5 0V4h.25A2.75 2.75 0 0118 6.75v8.5A2.75 2.75 0 0115.25 18H4.75A2.75 2.75 0 012 15.25v-8.5A2.75 2.75 0 014.75 4H5V2.75A.75.75 0 015.75 2zm-1 5.5a.25.25 0 00-.25.25v7.5c0 .138.112.25.25.25h10.5a.25.25 0 00.25-.25v-7.5a.25.25 0 00-.25-.25H4.75z" clip-rule="evenodd"/></svg>
      }
      @case ('play') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M6.3 2.84A1.5 1.5 0 004 4.11v11.78a1.5 1.5 0 002.3 1.27l9.34-5.89a1.5 1.5 0 000-2.54L6.3 2.84z" clip-rule="evenodd"/></svg>
      }
      @case ('stop') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4 5.25A2.25 2.25 0 016.25 3h7.5A2.25 2.25 0 0116 5.25v7.5A2.25 2.25 0 0113.75 15h-7.5A2.25 2.25 0 014 12.75v-7.5z" clip-rule="evenodd"/></svg>
      }
      @case ('home') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-3a1 1 0 01-1-1v-3H9v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z"/></svg>
      }
      @case ('bell') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 2a6 6 0 00-6 6c0 1.887-.454 3.665-1.257 5.234a.75.75 0 00.515 1.076 32.91 32.91 0 003.256.508 3.5 3.5 0 006.972 0 32.903 32.903 0 003.256-.508.75.75 0 00.515-1.076A11.448 11.448 0 0116 8a6 6 0 00-6-6zM8.05 14.943a33.54 33.54 0 003.9 0 2 2 0 01-3.9 0z" clip-rule="evenodd"/></svg>
      }
      @case ('chart') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path d="M15.5 2A1.5 1.5 0 0014 3.5v13a1.5 1.5 0 001.5 1.5h1a1.5 1.5 0 001.5-1.5v-13A1.5 1.5 0 0016.5 2h-1zM9.5 6A1.5 1.5 0 008 7.5v9A1.5 1.5 0 009.5 18h1a1.5 1.5 0 001.5-1.5v-9A1.5 1.5 0 0010.5 6h-1zM3.5 10A1.5 1.5 0 002 11.5v5A1.5 1.5 0 003.5 18h1A1.5 1.5 0 006 16.5v-5A1.5 1.5 0 004.5 10h-1z"/></svg>
      }
      @case ('dashboard') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M2.75 2A1.75 1.75 0 001 3.75v3.5c0 .966.784 1.75 1.75 1.75h3.5A1.75 1.75 0 008 7.25v-3.5A1.75 1.75 0 006.25 2h-3.5zm0 9A1.75 1.75 0 001 12.75v3.5c0 .966.784 1.75 1.75 1.75h3.5A1.75 1.75 0 008 16.25v-3.5A1.75 1.75 0 006.25 11h-3.5zm9-9A1.75 1.75 0 0010 3.75v3.5c0 .966.784 1.75 1.75 1.75h3.5A1.75 1.75 0 0017 7.25v-3.5A1.75 1.75 0 0015.25 2h-3.5zm0 9A1.75 1.75 0 0010 12.75v3.5c0 .966.784 1.75 1.75 1.75h3.5A1.75 1.75 0 0017 16.25v-3.5A1.75 1.75 0 0015.25 11h-3.5z" clip-rule="evenodd"/></svg>
      }
      @case ('history') {
        <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 2a8 8 0 105.61 13.61.75.75 0 00-1.06-1.06A6.5 6.5 0 1116.5 10a.75.75 0 001.5 0A8 8 0 0010 2zm-.75 3.75a.75.75 0 011.5 0v3.69l2.28 2.28a.75.75 0 11-1.06 1.06L9.22 10.03a.75.75 0 01-.22-.53V5.75z" clip-rule="evenodd"/></svg>
      }
    }
  `,
  host: { class: 'inline-block h-4 w-4 shrink-0' },
})
export class IconComponent {
  @Input() name: IconName = 'edit';
}
