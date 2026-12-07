type SearchValues = { from?: string; to?: string; date?: string };

export function SearchForm({ values = {} }: { values?: SearchValues }) {
  return (
    <form action="/flights" className="search-form" aria-label="Flight search">
      <label>From (airport code)<input name="from" placeholder="LHR" defaultValue={values.from} required pattern="[A-Za-z]{3}" maxLength={3} /></label>
      <label>To (airport code)<input name="to" placeholder="NAP" defaultValue={values.to} required pattern="[A-Za-z]{3}" maxLength={3} /></label>
      <label>Departure date<input type="date" name="date" defaultValue={values.date} required /></label>
      <button type="submit">Search flights</button>
    </form>
  );
}
