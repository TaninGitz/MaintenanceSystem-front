import Swal from 'sweetalert2';

// Preset SweetAlert2 instance — import THIS instead of Swal directly so every alert
// shares the same button colors/styling across the app.
const AppSwal = Swal.mixin({
  confirmButtonColor: '#0369a1',
  cancelButtonColor: '#94a3b8',
  buttonsStyling: true,
});

export default AppSwal;
