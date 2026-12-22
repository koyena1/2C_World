import { ClientListPage } from './ClientListPage';
import { ClientOverviewPage } from './ClientOverviewPage';
import { LocationsPage } from './LocationsPage';
import { VacanciesPage } from './VacanciesPage';
import { SpocsPage } from './SpocsPage';
import { IndustriesPage } from './IndustriesPage';

/** View ids of the Client Management pages (also the sidebar item ids and route keys). */
export const CLIENT_VIEWS = ['clients', 'client-overview', 'client-locations', 'client-vacancies', 'client-spocs', 'client-industries'];

export const isClientView = (view) => (CLIENT_VIEWS).includes(view);

/** Client Management: one page per sidebar submodule. */
export const ClientsModule = ({ view, onNavigate }) => {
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
