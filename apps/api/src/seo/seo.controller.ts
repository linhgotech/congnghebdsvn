import { Controller, Get, Header } from '@nestjs/common';
import { Public } from '../auth/decorators/roles.decorator';
import { RawResponse } from '../common/interceptors/response-envelope.interceptor';
import { SeoService } from './seo.service';

@Controller('api/v1/seo')
export class SeoController {
  constructor(private readonly seoService: SeoService) {}

  @Public()
  @Get('sitemap-data')
  getSitemapData() {
    return this.seoService.getSitemapData();
  }

  @Public()
  @RawResponse()
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Get('sitemap.xml')
  getSitemapXml() {
    return this.seoService.buildXmlSitemap();
  }
}
