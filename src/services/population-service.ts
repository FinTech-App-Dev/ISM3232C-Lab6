import { PopulationService } from "./population-service.intf";
import { Country, DataPoint } from "../domain";

import {
    WorldBankApiV2Indicators,
    WorldBankApiV2Params,
    WorldBankApiV2Formats,
    WorldBankApiV2,
    worldBankApiV2CountryResponseValidator,
    worldBankApiV2IndicatorResponseValidator,
    WorldBankApiV2CountryResponse,
    WorldBankApiV2IndicatorResponse
} from "./world-bank-api";

import ThrowReporter from "io-ts-reporters";

export class PopulationServiceImpl implements PopulationService {

    private readonly countriesApiBaseUrl: string;

    constructor(baseUrl: string) {
        if (!baseUrl || baseUrl.trim().length === 0) {
            throw new Error("The base URL must be provided!");
        }

        const lower = baseUrl.toLowerCase();

        if (!lower.startsWith("https://") && !lower.startsWith("http://")) {
            throw new Error(
                "The URL looks invalid. It should start with 'http://' or 'https://'"
            );
        }

        let cleanBaseUrl = baseUrl.trim();

        if (cleanBaseUrl.endsWith("/")) {
            cleanBaseUrl = cleanBaseUrl.slice(0, -1);
        }

        this.countriesApiBaseUrl =
            `${cleanBaseUrl}/${WorldBankApiV2.VERSION}/${WorldBankApiV2.COUNTRIES_API_PREFIX}`;

        console.log(
            `Population service initialized. Countries API URL: [${this.countriesApiBaseUrl}]`
        );
    }

    async getAllCountries(): Promise<Country[]> {
        const response = await fetch(
            `${this.countriesApiBaseUrl}?${WorldBankApiV2Params.FORMAT}=${WorldBankApiV2Formats.JSON}&${WorldBankApiV2Params.PER_PAGE}=320`
        );

        const checkedResponse = await this.checkResponseStatus(response);
        const jsonContent = await this.getJsonContent(checkedResponse);

        const validationResult =
            worldBankApiV2CountryResponseValidator.decode(jsonContent);

        ThrowReporter.report(validationResult);

        const countries =
            ((validationResult as any).value as WorldBankApiV2CountryResponse)[1];

        if (!countries || countries.length === 0) {
            throw new Error("No countries returned from API.");
        }

        return countries.map(country =>
            new Country(
                country.name,
                country.id,
                country.iso2Code,
                country.capitalCity,
                country.longitude,
                country.latitude
            )
        );
    }

    async getCountry(countryCode: string): Promise<Country> {
        if (!countryCode || countryCode.trim() === "") {
            throw new Error("The country code must be provided!");
        }

        const response = await fetch(
            `${this.countriesApiBaseUrl}/${countryCode}?${WorldBankApiV2Params.FORMAT}=${WorldBankApiV2Formats.JSON}`
        );

        const checkedResponse = await this.checkResponseStatus(response);
        const jsonContent = await this.getJsonContent(checkedResponse);

        const validationResult =
            worldBankApiV2CountryResponseValidator.decode(jsonContent);

        ThrowReporter.report(validationResult);

        const countries =
            ((validationResult as any).value as WorldBankApiV2CountryResponse)[1];

        if (!countries || countries.length === 0) {
            throw new Error("No country returned from API.");
        }

        if (countries.length > 1) {
            throw new Error(
                "More than one country was returned. This should not happen."
            );
        }

        const country = countries[0];

        return new Country(
            country.name,
            country.id,
            country.iso2Code,
            country.capitalCity,
            country.longitude,
            country.latitude
        );
    }

    async getTotalPopulation(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.TOTAL_POPULATION,
            country,
            dateRange,
            1000
        );
    }

    async getFemalePopulation(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.TOTAL_FEMALE_POPULATION,
            country,
            dateRange,
            1000
        );
    }

    async getMalePopulation(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.TOTAL_MALE_POPULATION,
            country,
            dateRange,
            1000
        );
    }

    async getAdultFemaleLiteracy(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.ADULT_FEMALE_LITERACY,
            country,
            dateRange,
            1000
        );
    }

    async getAdultMaleLiteracy(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.ADULT_MALE_LITERACY,
            country,
            dateRange,
            1000
        );
    }

    async getFemaleSurvivalToAge65(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.ADULT_FEMALE_SURVIVAL_TO_65,
            country,
            dateRange,
            1000
        );
    }

    async getMaleSurvivalToAge65(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.ADULT_MALE_SURVIVAL_TO_65,
            country,
            dateRange,
            1000
        );
    }

    async getLifeExpectancy(country: Country, dateRange: string): Promise<DataPoint[]> {
        return this.getIndicatorData(
            WorldBankApiV2Indicators.LIFE_EXPECTANCY,
            country,
            dateRange,
            1000
        );
    }

    private async checkResponseStatus(response: Response): Promise<Response> {
        if (!response) {
            throw new Error("A response must be provided!");
        }

        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
        }

        return response;
    }

    private async getJsonContent(response: Response): Promise<unknown> {
        if (!response) {
            throw new Error("A response must be provided!");
        }

        try {
            return await response.json();
        } catch (error: any) {
            throw new Error(
                `Could not parse the response body as JSON. Error: ${error?.message}`
            );
        }
    }

    private getBaseIndicatorApiUrlFor(
        indicator: WorldBankApiV2Indicators,
        country?: Country
    ): string {
        const countryCode = country ? country.id : "all";

        return `${this.countriesApiBaseUrl}/${countryCode}/${WorldBankApiV2.INDICATORS_API_PREFIX}/${indicator}`;
    }

    private async getIndicatorData(
        indicator: WorldBankApiV2Indicators,
        country: Country,
        dateRange: string,
        perPage: number
    ): Promise<DataPoint[]> {

        const response = await fetch(
            `${this.getBaseIndicatorApiUrlFor(indicator, country)}?${WorldBankApiV2Params.FORMAT}=${WorldBankApiV2Formats.JSON}&${WorldBankApiV2Params.PER_PAGE}=${perPage}&${WorldBankApiV2Params.DATE}=${dateRange}`
        );

        const checkedResponse = await this.checkResponseStatus(response);
        const jsonContent = await this.getJsonContent(checkedResponse);

        const validationResult =
            worldBankApiV2IndicatorResponseValidator.decode(jsonContent);

        ThrowReporter.report(validationResult);

        const dataPoints =
            ((validationResult as any).value as WorldBankApiV2IndicatorResponse)[1];

        if (!dataPoints) return [];

        return dataPoints
            .filter(dp => dp.value !== null)
            .map(dp => new DataPoint(dp.date, dp.value as number));
    }
}