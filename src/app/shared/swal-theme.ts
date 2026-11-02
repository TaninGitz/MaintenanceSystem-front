import Swal from 'sweetalert2';

// Preset SweetAlert2 instance — import THIS instead of Swal directly so every alert
// shares the same button colors/styling across the app.
const AppSwal = Swal.mixin({
  // mockup tokens (styles.css @theme): primary / muted
  confirmButtonColor: '#3056d3',
  cancelButtonColor: '#6b7389',
  confirmButtonText: 'ตกลง',
  cancelButtonText: 'ยกเลิก',
  buttonsStyling: true,
});

export default AppSwal;
