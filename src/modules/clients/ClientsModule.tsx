import React from 'react';
import { ClientListPage } from './ClientListPage';
import { ClientOverviewPage } from './ClientOverviewPage';
import { LocationsPage } from './LocationsPage';
import { VacanciesPage } from './VacanciesPage';
import { SpocsPage } from './SpocsPage';
import { IndustriesPage } from './IndustriesPage';

/** View ids of the Client Management pages (also the sidebar item ids and route keys). */
export const CLIENT_VIEWS = ['clients', 'client-overview', 'client-locations', 'client-vacancies', 'client-spocs', 'client-industries'] as const;
export type ClientView = (typeof CLIENT_VIEWS)[number];

export const isClientView = (view: string): view is ClientView => (CLIENT_VIEWS as readonly string[]).includes(view);

/** Client Management: one page per sidebar submodule. */
export const ClientsModule: React.FC<{ view: ClientView; onNavigate: (view: string) => void }> = ({ view, onNavigate }) => {
  switch (view) {
    case 'clients':
      return <ClientListPage onNavigate={onNavigate} />;
    case 'client-overview':
      return <ClientOverviewPage onNavigate={onNavigate} />;
    case 'client-locations':
      return <LocationsPage />;
    case 'client-vacancies':
      return <VacanciesPage />;
    case 'client-spocs':
      return <SpocsPage />;
    case 'client-industries':
      return <IndustriesPage />;
  }
};
