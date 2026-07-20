from django.conf import settings
from django.contrib import admin

admin.site.site_header = f"{settings.BUSINESS_SHORT_NAME} Admin"
admin.site.site_title = f"{settings.BUSINESS_SHORT_NAME} Admin"
admin.site.index_title = "Store management"
