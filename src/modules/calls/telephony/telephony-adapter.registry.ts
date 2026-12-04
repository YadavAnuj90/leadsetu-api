import { BadRequestException, Injectable } from '@nestjs/common';
import { ExotelTelephonyAdapter } from './exotel.adapter';
import { TataTeleTelephonyAdapter } from './tata-tele.adapter';
import { TwilioTelephonyAdapter } from './twilio.adapter';
import type {
  CloudTelephonyAdapter,
  CloudTelephonyProvider,
} from './telephony-adapter.interface';

@Injectable()
export class TelephonyAdapterRegistry {
  private readonly adapters: Map<CloudTelephonyProvider, CloudTelephonyAdapter>;

  constructor(
    exotel: ExotelTelephonyAdapter,
    tataTele: TataTeleTelephonyAdapter,
    twilio: TwilioTelephonyAdapter,
  ) {
    this.adapters = new Map<CloudTelephonyProvider, CloudTelephonyAdapter>([
      ['exotel', exotel],
      ['tata_tele', tataTele],
      ['twilio', twilio],
    ]);
  }

  getAdapter(provider: string): CloudTelephonyAdapter {
    const key = String(provider || '')
      .trim()
      .toLowerCase() as CloudTelephonyProvider;
    const adapter = this.adapters.get(key);
    if (!adapter) {
      throw new BadRequestException(
        `Unsupported telephony provider "${provider}". Supported: exotel, tata_tele, twilio.`,
      );
    }
    return adapter;
  }

  listSupportedProviders() {
    return Array.from(this.adapters.values()).map((a) => ({
      provider: a.provider,
      displayName: a.displayName,
    }));
  }
}
