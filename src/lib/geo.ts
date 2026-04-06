import { Country, State } from "country-state-city";

export function getCountries() {
  return Country.getAllCountries().map((country) => ({
    name: country.name,
    isoCode: country.isoCode,
  }));
}

export function getStates(countryCode: string) {
  return State.getStatesOfCountry(countryCode).map((state) => ({
    name: state.name,
    isoCode: state.isoCode,
  }));
}
